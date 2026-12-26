use unicode_normalization::UnicodeNormalization;

use crate::models::{Message, MessageAttachment, MessageFile};

/// Slack query operators (`in:#chan`, `from:@user`, ...) only make sense for Slack's own
/// search engine, so they are ignored by the local search.
const SLACK_OPERATORS: [&str; 9] = [
    "in:", "from:", "to:", "before:", "after:", "on:", "during:", "has:", "is:",
];

/// Lowercases and strips diacritics so `Trương` matches `truong` (accent/case-insensitive).
pub fn normalize_for_search(input: &str) -> String {
    input
        .nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .flat_map(char::to_lowercase)
        .map(|c| if c == 'đ' { 'd' } else { c })
        .collect()
}

pub(super) fn join_search_text(
    text: &str,
    user_name: &str,
    files: &[MessageFile],
    attachments: &[MessageAttachment],
) -> String {
    let mut parts: Vec<&str> = vec![text, user_name];
    for f in files {
        parts.push(&f.name);
        parts.extend(f.title.as_deref());
        parts.extend(f.text_preview.as_deref());
    }
    for a in attachments {
        parts.extend(a.title.as_deref());
        parts.extend(a.text.as_deref());
        parts.extend(a.fallback.as_deref());
        parts.extend(a.author_name.as_deref());
    }
    normalize_for_search(&parts.join(" "))
}

/// Text indexed for local search: body, author, file names/previews and link-unfurl text.
pub fn build_search_text(msg: &Message) -> String {
    join_search_text(
        &msg.text,
        msg.user_name.as_deref().unwrap_or(""),
        &msg.files,
        &msg.attachments,
    )
}

pub fn query_tokens(query: &str) -> Vec<String> {
    let mut tokens: Vec<String> = Vec::new();
    for raw in query.split_whitespace() {
        let lower = raw.to_lowercase();
        if SLACK_OPERATORS.iter().any(|op| lower.starts_with(op)) {
            continue;
        }
        let token = normalize_for_search(raw.trim_matches('"'));
        if !token.is_empty() && !tokens.contains(&token) {
            tokens.push(token);
        }
    }
    tokens
}

pub(super) fn escape_like(token: &str) -> String {
    token
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_vietnamese_case_and_accents() {
        assert_eq!(normalize_for_search("Trương ĐÌNH Quý"), "truong dinh quy");
    }

    #[test]
    fn tokenizes_and_skips_slack_operators() {
        assert_eq!(
            query_tokens("in:#general from:@bob Deploy \"Prod\" deploy"),
            vec!["deploy", "prod"]
        );
        assert!(query_tokens("   ").is_empty());
    }
}
