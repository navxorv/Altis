use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};

const WEAO_UA: &str = "WEAO-3PService";

fn client() -> AppResult<reqwest::Client> {
    reqwest::Client::builder()
        .user_agent(WEAO_UA)
        .build()
        .map_err(Into::into)
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct PlatformResponse {
    pub version: String,
    #[serde(rename = "clientVersionUpload")]
    pub client_version_upload: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct WeaoVersions {
    #[serde(rename = "Windows")]
    pub windows: String,
    #[serde(rename = "WindowsDate")]
    pub windows_date: String,
    #[serde(rename = "WindowsResponse")]
    pub windows_response: Option<PlatformResponse>,

    #[serde(rename = "Mac")]
    pub mac: String,
    #[serde(rename = "MacDate")]
    pub mac_date: String,
    #[serde(rename = "MacResponse")]
    pub mac_response: Option<PlatformResponse>,

    #[serde(rename = "Android")]
    pub android: String,
    #[serde(rename = "AndroidDate")]
    pub android_date: String,

    #[serde(rename = "iOS")]
    pub ios: String,
    #[serde(rename = "iOSDate")]
    pub ios_date: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct ExploitSlug {
    pub logo: String,
    #[serde(rename = "fullDescription")]
    pub full_description: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct WeaoExploit {
    pub title: String,
    pub version: String,
    #[serde(rename = "updatedDate")]
    pub updated_date: String,
    #[serde(rename = "updateStatus")]
    pub update_status: bool,
    pub detected: bool,
    pub free: bool,
    pub cost: String,
    pub platform: String,
    pub extype: String,
    pub rbxversion: String,
    #[serde(rename = "suncPercentage")]
    pub sunc_percentage: Option<u32>,
    #[serde(rename = "uncPercentage")]
    pub unc_percentage: Option<u32>,
    pub websitelink: String,
    pub discordlink: String,
    pub purchaselink: String,
    pub decompiler: bool,
    #[serde(rename = "multiInject")]
    pub multi_inject: bool,
    #[serde(rename = "hasIssues")]
    pub has_issues: bool,
    pub beta: bool,
    pub slug: Option<ExploitSlug>,
}

pub async fn get_versions(kind: &str) -> AppResult<WeaoVersions> {
    let endpoint = match kind {
        "current" | "future" | "past" => format!("https://weao.xyz/api/versions/{kind}"),
        _ => {
            return Err(AppError::msg(
                "invalid version kind (expected current, future, or past)",
            ))
        }
    };

    let resp = client()?.get(&endpoint).send().await?;
    if !resp.status().is_success() {
        return Err(AppError::msg(format!(
            "WEAO versions API returned HTTP {}",
            resp.status()
        )));
    }
    Ok(resp.json::<WeaoVersions>().await?)
}

pub async fn get_exploits() -> AppResult<Vec<WeaoExploit>> {
    let resp = client()?
        .get("https://weao.xyz/api/status/exploits")
        .send()
        .await?;
    if !resp.status().is_success() {
        return Err(AppError::msg(format!(
            "WEAO exploits API returned HTTP {}",
            resp.status()
        )));
    }
    Ok(resp.json::<Vec<WeaoExploit>>().await?)
}
