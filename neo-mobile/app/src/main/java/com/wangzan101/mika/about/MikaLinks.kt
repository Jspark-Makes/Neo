package com.wangzan101.mika.about

import java.net.URLEncoder

/** NEO support and release links. */
object MikaLinks {
    const val REPO = "https://github.com/Jspark-Makes/Neo"
    const val REPO_LABEL = "github.com/Jspark-Makes/Neo"
    const val README = "$REPO/blob/main/NEO_MOBILE.md"
    const val RELEASES = "$REPO/releases"
    const val NEW_ISSUE = "$REPO/issues/new"
    const val X = "mailto:jspark.official.neo@gmail.com?subject=NEO%20Phone%20Feedback"
    const val X_HANDLE = "jspark.official.neo@gmail.com"
    const val LATEST_RELEASE_API = "https://api.github.com/repos/Jspark-Makes/Neo/releases/latest"

    /** 反馈时预先填进问题模板的设备与版本信息。 */
    data class Device(
        val manufacturer: String,
        val model: String,
        val androidRelease: String,
        val sdk: Int,
        val versionName: String,
        val build: String,
    )

    /** 问题模板 .github/ISSUE_TEMPLATE/bug_report.yml;仓库关了空白问题,反馈必须指向模板。 */
    const val BUG_TEMPLATE = "mobile_bug_report.yml"

    /** 预先填进问题模板的字段(键是模板里的字段 id):Mika 版本、机型、安卓版本。 */
    fun issueFields(d: Device): Map<String, String> {
        val model = if (d.model.startsWith(d.manufacturer, ignoreCase = true)) d.model else "${d.manufacturer} ${d.model}"
        return linkedMapOf(
            "neo-version" to "${d.versionName} (${d.build})",
            "model" to model.trim(),
            "system" to "${d.androidRelease} (SDK ${d.sdk})",
        )
    }

    /** 新建问题的地址:打开问题模板并预填字段;参数按 URL 编码(空格写成 %20)。 */
    fun issueUrl(d: Device): String =
        "$NEW_ISSUE?template=$BUG_TEMPLATE&" + issueFields(d).entries.joinToString("&") { (k, v) -> "$k=${encode(v)}" }

    private fun encode(s: String): String = URLEncoder.encode(s, "UTF-8").replace("+", "%20")
}
