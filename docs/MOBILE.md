# Mobile/PWA — molde ESP-07

Breakpoint movel testado, safe-area, manifest com icones maskable
distintos, service worker com cache versionado quando PWA, alvo de
toque >= 44px e texto legivel sem zoom forcado.

## ESP-07: shortcuts, screenshots e share_target (baseline A125, 2026-12-20)

- App shortcuts no manifest: Lançamentos do caixa, DAS e dívidas, Checklist do mês. Cada url aponta para rota ou âncora real da página, com ícone servido `icons/icon-192.png`.
- Screenshots no manifest: 1280x800 (wide), em `screenshots/` no caminho servido, capturas reais da tela principal com `sizes`, `type` e `form_factor` conferidos no arquivo.
- share_target: N/A justificado. O app não recebe conteúdo compartilhado de outros aplicativos e não tem handler que leia parâmetros de compartilhamento (title, text ou url). Criar a entrada sem handler real seria decorativo e prometeria uma entrada que não existe. Se um dia houver entrada real por compartilhamento, o handler e o share_target entram juntos, com teste.
