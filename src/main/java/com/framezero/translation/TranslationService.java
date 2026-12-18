package com.framezero.translation;

import com.framezero.festival.Festival;
import com.framezero.festival.FestivalRepository;
import com.framezero.restaurant.client.GeminiClient;
import com.framezero.spot.Spot;
import com.framezero.spot.SpotRepository;
import com.framezero.translation.dto.ContentTranslationDto;
import jakarta.persistence.EntityNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 축제·놀거리 본문(설명·팁·운영 메모·요금 메모)을 Gemini로 번역하고 DB에 캐시.
 * 외부에서 임의 문장을 받지 않고, id로 DB 원문을 직접 꺼내 번역한다 (API 키 오남용 방지).
 */
@Slf4j
@Service
public class TranslationService {

    public enum ContentType { FESTIVAL, SPOT }

    private static final Duration FAIL_COOLDOWN = Duration.ofSeconds(60);
    private static final int MAX_SOURCE_CHARS = 6000;

    private final FestivalRepository festivalRepository;
    private final SpotRepository spotRepository;
    private final TranslationCacheRepository cacheRepository;
    private final GeminiClient geminiClient;
    private final ObjectMapper objectMapper;

    /** 번역 실패한 키 → 다시 시도해도 되는 시각 (Gemini 연속 호출 방지) */
    private final Map<String, Instant> failedUntil = new ConcurrentHashMap<>();

    public TranslationService(FestivalRepository festivalRepository, SpotRepository spotRepository,
                              TranslationCacheRepository cacheRepository, GeminiClient geminiClient,
                              ObjectMapper objectMapper) {
        this.festivalRepository = festivalRepository;
        this.spotRepository = spotRepository;
        this.cacheRepository = cacheRepository;
        this.geminiClient = geminiClient;
        this.objectMapper = objectMapper;
    }

    public ContentTranslationDto translate(ContentType type, long id, String lang) {
        Map<String, String> source = loadSource(type, id);
        if ("ko".equals(lang) || source.isEmpty()) return ContentTranslationDto.of("SAME", lang);

        String sourceJson = objectMapper.writeValueAsString(source);
        String hash = sha256(sourceJson);

        var cached = cacheRepository.findById(new TranslationCache.Key(hash, lang));
        if (cached.isPresent()) {
            Map<String, String> m = parse(cached.get().getTranslated());
            if (m != null) return toDto(lang, m);
        }

        String failKey = hash + "|" + lang;
        Instant until = failedUntil.get(failKey);
        if (until != null && Instant.now().isBefore(until)) return ContentTranslationDto.of("FAILED", lang);

        Map<String, String> translated = callGemini(sourceJson, source, lang);
        if (translated == null) {
            failedUntil.put(failKey, Instant.now().plus(FAIL_COOLDOWN));
            return ContentTranslationDto.of("FAILED", lang);
        }
        failedUntil.remove(failKey);

        try {
            cacheRepository.save(new TranslationCache(hash, lang, objectMapper.writeValueAsString(translated)));
        } catch (DataIntegrityViolationException e) {
            log.debug("[번역] 동시 저장 무시 {}", failKey);
        }
        return toDto(lang, translated);
    }

    private Map<String, String> loadSource(ContentType type, long id) {
        Map<String, String> m = new LinkedHashMap<>();
        switch (type) {
            case FESTIVAL -> {
                Festival f = festivalRepository.findById(id)
                        .orElseThrow(() -> new EntityNotFoundException("축제를 찾을 수 없습니다."));
                put(m, "description", f.getDescription());
                put(m, "tips", f.getTips());
            }
            case SPOT -> {
                Spot s = spotRepository.findById(id)
                        .orElseThrow(() -> new EntityNotFoundException("놀거리를 찾을 수 없습니다."));
                put(m, "description", s.getDescription());
                put(m, "tips", s.getTips());
                put(m, "hoursNote", s.getHoursNote());
                put(m, "feeNote", s.getFeeNote());
            }
        }
        return m;
    }

    private static void put(Map<String, String> m, String k, String v) {
        if (v != null && !v.isBlank()) m.put(k, v.strip());
    }

    @SuppressWarnings("unchecked")
    private Map<String, String> callGemini(String sourceJson, Map<String, String> source, String lang) {
        if (sourceJson.length() > MAX_SOURCE_CHARS) {
            log.info("[번역] 원문이 너무 김 {}자", sourceJson.length());
            return null;
        }
        String target = GeminiClient.langName(lang);
        String prompt = """
                다음 JSON은 일본 여행 앱의 축제·명소 안내문(한국어)이야. 각 값을 자연스러운 %s(으)로 번역해.
                규칙:
                - 같은 키를 가진 JSON 객체로만 답해. 키 추가·삭제 금지.
                - 시간·날짜·요금·숫자·URL은 그대로 유지.
                - 일본 고유명사(지명·신사·축제 이름 등)는 %s
                - 원문에 없는 내용 추가 금지, 생략 금지. 줄바꿈은 유지.

                %s""".formatted(target,
                "ja".equals(lang) ? "일본어 원래 표기로." : "일본어 원어 표기(한자) 또는 널리 쓰이는 표기로.",
                sourceJson);

        int maxTokens = Math.min(8000, 400 + sourceJson.length() * 3);
        Map<String, Object> raw = geminiClient.generateJson(prompt, maxTokens, Map.class);
        if (raw == null) return null;

        Map<String, String> out = new LinkedHashMap<>();
        for (String k : source.keySet()) {
            Object v = raw.get(k);
            if (!(v instanceof String str) || str.isBlank()) {
                log.info("[번역] 응답에 {} 없음", k);
                return null;
            }
            out.put(k, str.strip());
        }
        log.info("[번역] 성공 lang={} 칸 {}개", lang, out.size());
        return out;
    }

    @SuppressWarnings("unchecked")
    private Map<String, String> parse(String json) {
        try {
            return objectMapper.readValue(json, Map.class);
        } catch (Exception e) {
            return null;
        }
    }

    private static ContentTranslationDto toDto(String lang, Map<String, String> m) {
        return new ContentTranslationDto("OK", lang,
                m.get("description"), m.get("tips"), m.get("hoursNote"), m.get("feeNote"));
    }

    private static String sha256(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
