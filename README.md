# Lorebook Ordering (Sloth) · STLO

In Memory Books, you can enable recommended budgets and priority scores (Nexus 4, Memory 2) once per unconfigured book after saving; saved priorities are retained.

메모리북에서 **예산관리기 권장 설정 자동 적용**을 켜면 다음 수집을 저장할 때 예산이 지정되지 않은 기억 전용 로어북에 한 번만 적용합니다. 우선 점수는 Nexus 4, Memory 2이며 이미 지정한 점수는 유지합니다.

A fork of [SillyTavern-LorebookOrdering by Aiko Hanasaki](https://github.com/aikohanasaki/SillyTavern-LorebookOrdering). Manage lorebook priorities, token budgets, character-specific settings and optional Jev recall.

**[English guide](https://ambasas2.github.io/en/lorebook-ordering.html) | [한국어 사용 설명서](https://ambasas2.github.io/ko/lorebook-ordering.html)**

[Four-extension guide](https://ambasas2.github.io/en/sloth-guide.html) | [기억 확장 4종 연동](https://ambasas2.github.io/ko/sloth-guide.html)

Select the question mark at the top for help with the current tab.

창 위쪽의 물음표를 누르면 현재 탭의 사용법을 볼 수 있습니다.

Close dismisses the window immediately when there are no unsaved changes. Otherwise choose Save and close, Close without saving, or Keep editing. If saving fails, the window stays open.

닫기를 누르면 변경 사항이 없을 때 바로 닫힙니다. 저장하지 않은 변경 사항이 있다면 저장 후 닫기, 저장 없이 닫기, 계속 편집 중 선택할 수 있습니다. 저장에 실패하면 창은 닫히지 않습니다.

## Installation / 설치

Paste the URL into SillyTavern's extension installer, install and reload.

    https://github.com/AmbasaS2/sloth-lorebook-ordering

> [!IMPORTANT]
> Lorebook Ordering (Sloth) uses a separate internal identifier and can be installed alongside the original. Enable lorebook budget and ordering controls in only one extension at a time. If replacing an older installation of this extension, back up your settings, remove only that installation, and reinstall using the URL above.
> 로어북 예산관리기 (Sloth)는 별도의 내부 식별자를 사용하므로 원작 확장과 함께 설치할 수 있습니다. 로어북 예산 및 순서 제어는 한 번에 한 확장에서만 사용해 주세요. 이 확장의 이전 설치본을 교체할 때는 설정을 백업하고 해당 설치본만 삭제한 뒤 위 주소로 재설치하세요.

Open Lorebook Budget Management from the Extensions menu. Jev uses one shared switch for all one-to-one chats; see the help icon beside Use Jev for its scope. Group chats retain per-book activation. Jev recall is optional and sends eligible context to the selected provider; provider limits and charges apply.

입력창 옆 확장 메뉴에서 로어북 예산 관리기를 엽니다. 로어북별 우선순위, 토큰 예산, 캐릭터별 설정과 선택형 Jev 회상을 지원합니다. Jev 사용 여부는 모든 1:1 채팅에 공통이며, 적용 범위는 Jev 사용 옆 도움말에서 확인할 수 있습니다. 그룹 채팅은 책별 설정을 유지합니다. Jev는 선택한 공급자에 관련 맥락을 보내며 공급자의 한도와 과금이 적용됩니다.

Jev selection styles: Strict → Cautious → Balanced (default) → Generous. Cautious includes essential lore plus lore with a clear, direct benefit to the imminent reply. Bonus is a separate option.

Jev 기본 판정 성향: 엄격 → 신중 → 균형(기본값) → 관대. 신중은 필수 로어와 다음 답변에 직접적이고 구체적인 도움이 되는 로어를 선택합니다. 보너스는 별도 옵션입니다.

Report bugs using the Debug logs button in settings. 오류 제보 시 설정창의 디버그 로그를 복사해 주세요.

## Credits, documentation & license

- Original: [Aiko Hanasaki](https://github.com/aikohanasaki/SillyTavern-LorebookOrdering)
- Fork modifications and documentation: AmbasaS2.
- [Original guides](https://github.com/aikohanasaki/SillyTavern-LorebookOrdering/tree/main/guides) · [Translated upstream readmes](https://github.com/aikohanasaki/SillyTavern-LorebookOrdering/tree/main/readmes) · [Changelog](CHANGELOG.md)
- [Technical notes](docs/)
- [GNU Affero General Public License v3.0](LICENSE). Preserve upstream copyright and license notices.

Copyright © 2026 AmbasaS2. Thanks to the original author and contributors.

<!-- Maintain detailed guide on the website; do not replace the website source snapshot with this abbreviated README. -->
