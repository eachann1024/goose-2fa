"""Regression tests for publish_notice_feed.py Markdown structure and section matching."""
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import publish_notice_feed as feed


class MarkdownStructureTests(unittest.TestCase):
    def test_structure_always_matches_line_kind_counts(self):
        samples = [
            "# Changelog\n\n## 2026-11-22 · v0.1.58\n- Fix bug\n",
            "  ## Indented heading\n   ### Level 3\n- Item\n",
            "#\n##\n###   \n",
            "    # 4-space code block\n    ## 2026-11-22\n",
            "#\nnext line\n-\nnext line\n",
            "1. First\n  * Second\n\t• Third\n",
        ]
        for sample in samples:
            with self.subTest(sample=sample):
                kinds = [feed.line_kind(line) for line in sample.splitlines()]
                expected_headings = sum(1 for kind in kinds if kind.startswith("heading:"))
                expected_items = sum(1 for kind in kinds if kind == "list")
                self.assertEqual(feed.structure(sample), (expected_headings, expected_items))

    def test_indented_atx_heading_translation_is_accepted(self):
        source = "  ## Notes\n- Keep format\n"
        translated = "## 说明\n- 保持格式\n"
        self.assertEqual(feed.ensure_structure(source, translated), translated)

    def test_bare_dash_before_newline_is_not_counted_as_list_item(self):
        self.assertEqual(feed.structure("-\nnext line\n"), (0, 0))
        self.assertEqual(feed.structure("#\n"), (1, 0))

    def test_commonmark_atx_heading_levels_and_4_space_code_lines(self):
        self.assertEqual(feed.line_kind("# Title"), "heading:1")
        self.assertEqual(feed.line_kind("   ### Indented"), "heading:3")
        self.assertEqual(feed.line_kind("##"), "heading:2")
        self.assertEqual(feed.line_kind("    ## Code block"), "text")
        self.assertEqual(feed.line_kind("#tag"), "text")

    def test_heading_level_mismatch_is_rejected(self):
        with self.assertRaises(ValueError):
            feed.ensure_structure("## Release\n- Fix\n", "### 发布\n- 修复\n")

    def test_restore_preserves_surrounding_blank_lines(self):
        section = "\n\n## 2026-11-22 · v0.1.58\n- Fix\n\n"
        restored = feed.restore(section, "## 2026-11-22 · v0.1.58\n- 修复")
        self.assertEqual(restored, "\n\n## 2026-11-22 · v0.1.58\n- 修复\n\n")

    def test_blank_line_shift_is_rejected(self):
        source = "## Title\n\n- Item\n"
        moved = "## 标题\n- 条目\n\n"
        with self.assertRaises(ValueError):
            feed.ensure_structure(source, moved)


class SectionKeyAndCacheTests(unittest.TestCase):
    def test_section_keys_for_versioned_dated_preamble_and_unkeyed(self):
        self.assertEqual(feed.section_key("## 2026-11-22 · v0.1.58\n- Fix\n", 1), "v:0.1.58")
        self.assertEqual(feed.section_key("## 2026-10-10\n- Note\n", 1), "d:2026-10-10")
        self.assertEqual(feed.section_key("# Changelog\n", 0), "preamble")
        self.assertEqual(feed.section_key("  # Indented H1\n", 0), "preamble")
        self.assertEqual(feed.section_key("## Unreleased\n- Pending\n", 1), "")
        self.assertEqual(feed.section_key("## Not H1 preamble\n", 0), "")
        self.assertEqual(feed.section_key("#\n", 0), "")
        self.assertEqual(feed.section_key("Plain text intro\n", 0), "")

    def test_indented_code_lines_never_match_section_key(self):
        self.assertEqual(feed.section_key("    # Indented code\n", 0), "")
        self.assertEqual(feed.section_key("    ## 2026-11-22 · v0.1.58\n", 1), "")
        self.assertEqual(feed.section_key("    ## 2026-10-10\n", 1), "")

    def test_reuses_unchanged_cached_sections_without_api_call(self):
        source = "# Changelog\n\n## 2026-11-22 · v0.1.58\n- Add feature\n\n## 2026-10-10\n- Initial\n"
        cached_md = "# 更新日志\n\n## 2026-11-22 · v0.1.58\n- 新增功能\n\n## 2026-10-10\n- 初始版本\n"
        cached_feed = json.dumps({
            "schema": 1,
            "version": "0.1.58",
            "date": "2026-11-22",
            "markdown": cached_md,
            "section_hashes": feed.compute_section_hashes(source),
        })
        with mock.patch.object(feed, "request_translation", side_effect=AssertionError("should reuse cache")):
            result = feed.translate(source, mock=False, cached_feed=cached_feed)
        self.assertEqual(result, cached_md)

    def test_retries_structure_mismatch_errors_from_translation(self):
        source = "## 2026-11-22 · v0.1.58\n- Add feature\n"
        bad_output = "### 2026-11-22 · v0.1.58\n- 新增功能\n"
        good_output = "## 2026-11-22 · v0.1.58\n- 新增功能\n"
        with (
            mock.patch.dict("os.environ", {"CI_AI_KEY": "test-key"}),
            mock.patch.object(feed, "request_translation", side_effect=[bad_output, good_output]) as req,
            mock.patch.object(feed.time, "sleep"),
        ):
            result = feed.translate(source, mock=False, cached_feed=None)
        self.assertEqual(result, good_output)
        self.assertEqual(req.call_count, 2)

    def test_skips_api_call_for_already_chinese_sections(self):
        source = "## 2026-12-11 · v0.1.66\n\n• 切换分组更顺滑，不再先闪横线。\n\n## 2026-05-26（晚）\n\n• 输入 `2fa github` 直接搜索并粘贴。\n"
        with mock.patch.object(feed, "request_translation", side_effect=AssertionError("should not call AI for Chinese")):
            result = feed.translate(source, mock=False, cached_feed=None)
        self.assertEqual(result, source)
        self.assertEqual(feed.section_key("## 2026-05-26（晚）\n- 测试\n", 1), "d:2026-05-26:（晚）")


if __name__ == "__main__":
    unittest.main()
