package com.framezero.translation;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.io.Serializable;
import java.time.LocalDateTime;

@Entity
@Table(name = "translation_cache")
@IdClass(TranslationCache.Key.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TranslationCache {

    @Id
    @Column(name = "source_hash", length = 64)
    private String sourceHash;

    @Id
    @Column(length = 8)
    private String lang;

    @Lob
    @Column(nullable = false)
    private String translated;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public TranslationCache(String sourceHash, String lang, String translated) {
        this.sourceHash = sourceHash;
        this.lang = lang;
        this.translated = translated;
    }

    @Getter
    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        private String sourceHash;
        private String lang;
    }
}
