package com.framezero.translation;

import com.framezero.translation.TranslationService.ContentType;
import com.framezero.translation.dto.ContentTranslationDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/translations")
@Tag(name = "Translation", description = "축제·놀거리 본문 자동 번역 (Gemini + DB 캐시)")
@Validated
public class TranslationController {

    private final TranslationService translationService;

    public TranslationController(TranslationService translationService) {
        this.translationService = translationService;
    }

    @GetMapping
    @Operation(summary = "본문 번역 (status: OK | FAILED | SAME). 원문은 서버가 id로 직접 조회")
    @SecurityRequirements
    public ContentTranslationDto translate(
            @RequestParam ContentType type,
            @RequestParam @Min(1) long id,
            @RequestParam
            @Pattern(regexp = "^(ko|ja|en|zh-CN|zh-TW|th|vi)$", message = "지원하지 않는 언어입니다")
            String lang) {
        return translationService.translate(type, id, lang);
    }
}
