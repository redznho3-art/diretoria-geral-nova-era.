# DIRETORIA NOVA ERA — DGNE

Projeto inicial funcional com:
- Interface responsiva (celular/computador)
- Login Google pelo Firebase Authentication
- Backend próprio Node.js + Express
- Firebase Admin SDK + Firestore
- Aula e avaliação com registro de conclusão
- Hierarquia dinâmica (criar/editar cargos)
- Perfil do membro e próximo cargo
- Comunicados
- Painel administrativo separado
- Gerador de keys aleatórias, com validade e uso individual

## 1. Pré-requisitos
- Node.js 20 ou superior
- Projeto criado no Firebase
- Firestore Database ativado
- Firebase Authentication > Sign-in method > Google ativado

## 2. Configurar Firebase
1. No Firebase Console, crie um projeto.
2. Ative Authentication > Google.
3. Crie o Firestore Database.
4. Em Configurações do projeto > Seus apps, registre um app Web.
5. Copie `apiKey`, `authDomain`, `projectId` e `appId` para `public/app.js`.
6. Em Configurações do projeto > Contas de serviço, gere uma chave privada para o Admin SDK.
7. Salve o JSON como `serviceAccountKey.json` na raiz do projeto. Não compartilhe nem publique esse arquivo.
8. No Firebase Authentication, adicione o domínio do site em Authorized domains.

## 3. Configurar o servidor
```bash
npm install
cp .env.example .env
```
Edite `.env` e coloque o e-mail Google do administrador em `ADMIN_EMAILS`.
No Windows, copie `.env.example` para `.env` manualmente se `cp` não estiver disponível.

## 4. Rodar localmente
```bash
npm start
```
Abra `http://localhost:3000`.

## 5. Segurança administrativa
- O painel exige login Google verificado e e-mail explicitamente listado em `ADMIN_EMAILS`.
- `REDCHEFFBRSIL` é somente o identificador discreto da rota/painel; não é uma senha segura.
- Nunca coloque a chave privada Firebase, `.env` ou tokens no frontend.
- Para produção, use HTTPS, configure domínio autorizado, restrinja CORS se adicionar origens externas, faça backup do Firestore e mantenha dependências atualizadas.
- O primeiro usuário que entra recebe o cargo inicial DGNE-ALU. Promoções são administrativas.
- O endpoint de keys cria códigos aleatórios de uso individual e registra hash no Firestore.

## 6. Estrutura
- `server.js`: API, autenticação, regras administrativas e inicialização dos dados
- `public/index.html`: interface
- `public/style.css`: visual verde/preto/dourado
- `public/app.js`: Firebase Google Auth e telas
- `firestore.rules`: bloqueio de acesso direto pelo cliente

## Observações importantes
Este pacote é uma base executável, mas exige inserir as credenciais do seu próprio Firebase e publicar em um servidor Node.js. Não existe login Google funcional sem configurar o projeto Firebase real. Antes de usar com membros, teste em ambiente privado.
