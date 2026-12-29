# Louvor Logos — PWA independente (versão de migração)

O portal é um PWA React/Vite + Cloudflare Worker/D1 com login Google via OpenID Connect (sem ChatGPT e sem acessar arquivos privados do Google). O banco inicia **vazio** e a proprietária autorizada é configurada no servidor. Os dados reais não estão no pacote público nem no código do Worker.

## Pré-requisitos e plano gratuito
- Conta Cloudflare sob controle do ministério, no plano Workers Free, com subdomínio `workers.dev`. Não ativar plano pago ou cartão sem autorização.
- Projeto Google Cloud sob a mesma guarda institucional, com um cliente OAuth do tipo aplicativo Web. Solicitar somente os escopos OpenID, e-mail e perfil. Login não requer Firebase, API de IA, nem conta ChatGPT.
- Node.js 22.13+ e npm, apenas no computador de quem efetua a implantação; depois de publicado não precisa ficar ligado.

## Infraestrutura publicada em 28/12/2026

- URL principal: https://louvor-logos.louvoradlogosgja.workers.dev/ (verificada no navegador: somente a tela de configuração pendente do Louvor Logos e botão de instalação).
- Conta institucional: louvoradlogosgja@gmail.com.
- Worker `louvor-logos`: código do backend publicado por meio do editor do painel, com o vínculo `DB` para D1 e `ASSETS` para outro Worker.
- Worker `louvor-logos-assets`: interface estática sem dados pessoais.
- Banco D1 `louvor-logos`: tabela `portal` criada, ainda vazia. A conta em produção foi definida em `ADMIN_EMAIL` e o endereço em `PUBLIC_ORIGIN`; os logs de invocação foram desativados. Nenhum segredo foi configurado e nenhum dado histórico foi importado.
- **Pendente:** configurar login Google e testar entrada e permissões. O console do Google Cloud retornou HTTP 403 no navegador utilizado. A página atual retorna mensagem de infraestrutura pendente, não está pronta para o uso dos integrantes.
- Para manutenção futura da implantação já existente, use os dois arquivos de configuração `wrangler.assets.jsonc` e `wrangler.production.jsonc`, que registram a arquitetura e o D1 implantado. Estes arquivos separam a produção da configuração de desenvolvimento local; a implantação pela CLI com eles ainda não foi ensaiada, pois a publicação ocorreu pelo painel. Antes de qualquer nova implantação, faça um backup privado, confira as vinculações e credenciais e execute um dry-run. Não execute o comando genérico `npm run deploy` sobre a conta publicada: ele usa a configuração local. Os ativos e o Worker podem ser atualizados pelo painel.
- Para configurar o cliente OAuth na implantação existente, o callback exato é `https://louvor-logos.louvoradlogosgja.workers.dev/auth/callback`. O ID e os segredos ficam apenas nas variáveis/segredos de produção, nunca no pacote público.

## Configurar uma NOVA hospedagem (passos originais; já realizados na conta acima até a publicação)
1. Execute `npm ci`, `npm run check`, `npm test` e `npm run build`.
2. Autentique a CLI oficial: `npx wrangler login`. Se o executor não puder alcançar a Cloudflare, realize a autenticação e a implantação em ambiente autorizado.
3. Crie o banco D1 no plano gratuito: `npx wrangler d1 create louvor-logos`. Copie seu ID para `d1_databases[0].database_id` em `wrangler.jsonc`. Aplique: `npx wrangler d1 migrations apply louvor-logos --remote`.
4. Publique o aplicativo inicialmente **sem dados reais e sem login ativado**: `npx wrangler deploy`. Ele não deve exibir nenhum dado, apenas indicar configuração pendente. Copie a URL HTTPS exata retornada.
5. No Google Cloud Console, configure a tela de consentimento OAuth e crie o cliente Web, com URI de redirecionamento exatamente `URL_DO_PORTAL/auth/callback` (por exemplo, o endereço HTTPS da etapa anterior mais `/auth/callback`). Para testes, adicione apenas as contas de teste autorizadas; para liberar todos, verifique a configuração de audiência e publicação do Google.
6. Em `wrangler.jsonc`, altere PUBLIC_ORIGIN para a URL exata, sem barra no final, GOOGLE_CLIENT_ID para o identificador do cliente Google e confirme ADMIN_EMAIL como a conta institucional.
7. Configure **segredos somente pelo painel da Cloudflare ou pelos prompts da CLI**, jamais no código/arquivo público/chat. Use `npx wrangler secret put GOOGLE_CLIENT_SECRET` e `npx wrangler secret put SESSION_SECRET`, este último gerado aleatoriamente com no mínimo 32 caracteres (ex.: 32 bytes criptograficamente aleatórios codificados em hexadecimal). Não copie esses valores para o repositório.
8. Publique novamente. Abra a URL, clique em Entrar com Google, selecione a conta institucional e confirme acesso à Administração. A primeira conta que visita o portal não ganha privilégios automaticamente. O proprietário configurado é o único que pode inicializar o banco vazio/restaurar o backup.

## Transferir os dados
- Abra o portal anterior, acesse Administração > Exportar backup. Esse arquivo terá os dados mais recentes no momento da exportação.
- Se nunca houve edição posterior ao histórico importado, pode usar o backup inicial separado fornecido com a migração. Ele contém 633 registros históricos, 14 integrantes ativos e calendário provisório; não é uma exportação da base publicada em tempo real.
- **Somente após a autorização da transferência** e login institucional validado: no novo PWA, Administração > Restaurar backup anterior. O recurso exige conta proprietária e só permite restauração antes do cadastro de contas no novo portal.
- Contas de acesso do antigo ChatGPT não são reutilizadas. Cada pessoa entra com Google e a liderança vincula/aprova o cadastro ao perfil já existente.
- Antes de liberar, confira permissões com uma conta externa de teste, importadores de arquivos no Android/iOS, alteração de escala em dois dispositivos e exportação de backup. Não compartilhar dados reais no link público sem autenticação.

## Uso e manutenção
Abra o site no Chrome ou Safari e instale na tela inicial. O PWA não guarda dados pessoais no cache do service worker; existe apenas uma tela offline genérica. O arquivo de trabalho PDF/imagem é processado no dispositivo e somente as datas confirmadas são enviadas ao banco. Calendário da igreja aceita XLSX, CSV e lista de texto. As atualizações de escalas são compartilhadas pelo D1; para nova versão, siga a configuração de produção descrita acima; a publicação atual separa interface e servidor em dois Workers. Preserve o vínculo D1 e faça backup antes de qualquer mudança. Os links para envio WhatsApp são manuais; não foi ativada API de mensagens.

O banco usa um único registro JSON com revisão otimista na versão atual (limite de 1,8 MB por estado). Quando o uso crescer, migrar para tabelas normalizadas e manter cópias de segurança. O limite gratuito do Workers inclui CPU curta por requisição: medir as operações reais após a implantação. Não habilitar cobrança automática. Login OIDC e instalação em dispositivos reais dependem ainda da infraestrutura publicada.

## Testes locais
`npm run check`, `npm test` (sintéticos, sem dados reais) e `npm run build`. O código do Worker também foi compilado localmente sem dados do histórico. O fluxo de OAuth real só pode ser testado depois da criação do cliente Google. O projeto pode ser desenvolvido e atualizado sem expor senhas, tokens ou backups a um repositório público.
