-- 콘텐츠 자동 번역 캐시 (Gemini)
-- source_hash: 원문 묶음(JSON)의 SHA-256 hex → 원문이 바뀌면 키가 달라져 자동으로 다시 번역
-- lang: ja / en / zh-CN / zh-TW
-- translated: 번역 결과 JSON ({"description": "...", "tips": "...", ...})
CREATE TABLE translation_cache (
    source_hash  VARCHAR2(64 CHAR) NOT NULL,
    lang         VARCHAR2(8 CHAR)  NOT NULL,
    translated   CLOB              NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT pk_translation_cache PRIMARY KEY (source_hash, lang)
);
