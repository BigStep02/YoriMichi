package com.framezero.translation.dto;

/** 축제·놀거리 본문 번역. 원문이 없던 칸은 null. status: OK | FAILED | SAME(한국어·원문 없음) */
public record ContentTranslationDto(
        String status,
        String lang,
        String description,
        String tips,
        String hoursNote,
        String feeNote
) {
    public static ContentTranslationDto of(String status, String lang) {
        return new ContentTranslationDto(status, lang, null, null, null, null);
    }
}
