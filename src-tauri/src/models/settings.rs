use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub theme: String,
    pub accent: String,
    pub text_size: String,
    pub line_spacing: String,
    pub sidebar_width: u32,
    pub sidebar_collapsed: bool,
    #[serde(default = "default_spellcheck_language")]
    pub spellcheck_language: String,
    #[serde(default)]
    pub open_folders: Vec<String>,
    #[serde(default)]
    pub last_opened_path: Option<String>,
    #[serde(default = "default_language")]
    pub language: String,
}

fn default_language() -> String {
    "en".into()
}

fn default_spellcheck_language() -> String {
    "both".into()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            accent: "white".into(),
            text_size: "medium".into(),
            line_spacing: "normal".into(),
            sidebar_width: 240,
            sidebar_collapsed: false,
            spellcheck_language: "both".into(),
            open_folders: Vec::new(),
            last_opened_path: None,
            language: "en".into(),
        }
    }
}

impl AppSettings {
    pub fn sanitized(mut self) -> Self {
        let themes = ["light", "dark", "oled", "system"];
        if !themes.contains(&self.theme.as_str()) {
            self.theme = "system".into();
        }
        let accents = [
            "blue", "green", "orange", "yellow", "purple", "pink", "red", "brown", "white",
        ];
        if !accents.contains(&self.accent.as_str()) {
            self.accent = "white".into();
        }
        let sizes = ["small", "medium", "large"];
        if !sizes.contains(&self.text_size.as_str()) {
            self.text_size = "medium".into();
        }
        let spacing = ["tight", "normal", "loose"];
        if !spacing.contains(&self.line_spacing.as_str()) {
            self.line_spacing = "normal".into();
        }
        self.sidebar_width = self.sidebar_width.clamp(200, 400);
        let spellchecks = ["off", "english", "indonesian", "both"];
        if !spellchecks.contains(&self.spellcheck_language.as_str()) {
            self.spellcheck_language = "both".into();
        }
        let mut open: Vec<String> = Vec::new();
        for raw in &self.open_folders {
            let candidate = raw.trim().replace('\\', "/");
            let valid = !candidate.is_empty()
                && !candidate.starts_with('/')
                && !candidate
                    .split('/')
                    .any(|part| part.is_empty() || part == "." || part == "..");
            if valid && !open.contains(&candidate) {
                open.push(candidate);
            }
        }
        self.open_folders = open;
        if self.language != "id" && self.language != "en" {
            self.language = "en".into();
        }
        if let Some(raw) = &self.last_opened_path {
            let candidate = raw.trim().replace('\\', "/");
            let valid = !candidate.is_empty()
                && !candidate.starts_with('/')
                && !candidate
                    .split('/')
                    .any(|part| part == "..");
            self.last_opened_path = if valid { Some(candidate) } else { None };
        }
        self
    }
}
