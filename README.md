# Plataforma ASPRA-MS

Site público, Área do Associado e painel de gestão (CRM) da ASPRA-MS, com login único por CPF.
React + Vite + TypeScript + Supabase, publicado no Netlify (push na `main`).

```bash
npm install
npm run dev      # sem .env.local abre em modo demonstração (senha aspra2026)
npm run build
```

Copie `.env.example` para `.env.local` com a URL e a chave **pública** do Supabase.
Perfis fictícios sem banco: `?simular=presidente` (ou outro perfil de `src/lib/preview.ts`) e `?simular=associado`.

Documentação: [PROJECT](PROJECT.md) · [ARCHITECTURE](ARCHITECTURE.md) · [STATUS](STATUS.md) · [ROADMAP](ROADMAP.md) · [CHANGELOG](CHANGELOG.md) · [CLAUDE](CLAUDE.md)
