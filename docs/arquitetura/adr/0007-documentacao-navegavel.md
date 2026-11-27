# 0007 — Documentação navegável com MkDocs Material

**Status:** aceita

**Contexto:** a documentação cresceu (guia para iniciantes, especificação, ADRs, fluxo, trade-offs) e estava espalhada em arquivos Markdown com links relativos. Ler no GitHub funciona, mas não há busca, menu nem uma trilha clara para quem está começando.

**Decisão:** manter os arquivos em Markdown na pasta `docs/` como fonte única e gerar um site com **MkDocs Material**, servido por um serviço Docker opcional (`docker compose --profile docs up`, porta `${DOCS_PORT:-8092}`). O `nav` e o tema ficam em `mkdocs.yml`; o README continua linkando os arquivos originais, então quem não usa o site não perde nada.

**Alternativas consideradas:** GitBook/GitBucket exigiriam conta e sincronização externa; VitePress adicionaria Node ao fluxo, que hoje é só PHP + Docker; continuar só no GitHub não resolve busca e navegação para iniciantes. O MkDocs não interfere no runtime do sistema: é uma imagem separada, usada apenas para ler a documentação.

**Consequências:** os links internos precisam ser relativos e válidos (o build roda com `strict`); o site depende de `mkdocs.yml` atualizado ao criar/renomear páginas. Diagramas usam Mermaid via CDN do Material, então a visualização offline pode não renderizar. A fonte de verdade continua sendo o PDF de requisitos e `docs/arquitetura/especificacao.md`; o site é apenas a camada de leitura. **Se mudar:** trocar o `docs` no `compose.yaml` e o `mkdocs.yml`; o conteúdo Markdown permanece.
