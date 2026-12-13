# Phone ribbon File placement — [20261213-0507.406](https://github.com/iiankehn/slate-forge-web/releases/tag/20261213-0507.406)

On phone portrait layouts, File sits immediately before Home in the ribbon tab row. The mode selector, Compact and collapse stay together on their own row. File remains an accessible button that opens Backstage and receives focus on close. Tablet and desktop layout rules remain unchanged.

Browser regression checks exercise 320px and 390px phone widths, both ribbon modes, editing focus, touch, keyboard navigation across the tabs, horizontal scrolling and an 800px tablet viewport.

[PR #102](https://github.com/iiankehn/slate-forge-web/pull/102) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49068689641) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49070013806). Each passed 906 Node tests, 20 tooling checks, 615 browser cases across five profiles and LibreOffice Writer exchange checks. The phone tests check 320px and 390px widths with touch, keyboard navigation and editing focus. File precedes Home and the mode controls stay on a separate row. The 800px tablet browser check keeps File, tabs and mode controls on a single row, consistent with the pre-change 852px landscape capture. [Prior landscape artifact](https://github.com/iiankehn/slate-forge-web/actions/runs/49065057096/artifacts/16655648365). Physical iPhone and native keyboard behavior were outside this verification. [Screenshot artifacts](https://github.com/iiankehn/slate-forge-web/actions/runs/49068689641#artifacts).

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49071252674) promoted artifact `16657706593` (50,295,844 bytes) from main run 49070013806, attempt 1, commit `b0b87bbf96596a057b3730c4d4b98d91cf190769`. Archive SHA-256 `5441e38acbf3621e7b0bac982d74fd86203e34384cb6a4bfbc68b7ac22938542`. All 56 live shell and worker URLs matched. Worker cache digest `a4f009e942a99b75`.

The accepted PR source was `c24e75fe42b4dcb1382d5922bce4d9d133fd5191`. [Ribbon ownership](SETTINGS.md).
