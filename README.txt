PAINEL TUTORIA — PWA

Arquivos principais:
- index.html: painel responsivo com Firebase.
- manifest.webmanifest: instalação como aplicativo.
- sw.js: funcionamento do painel em modo offline (interface e último cache local).
- icons/: ícones para Android, iPhone e desktop.
- firebase.json e .firebaserc: configuração para Firebase Hosting.

PUBLICAÇÃO NO FIREBASE HOSTING
1. Instale o Firebase CLI: npm install -g firebase-tools
2. Abra um terminal dentro desta pasta.
3. Execute: firebase login
4. Execute: firebase deploy --only hosting

IMPORTANTE
- A instalação PWA exige HTTPS ou localhost. Abrir o index.html diretamente por file:// não permite registrar o Service Worker.
- No Android/Chrome, use o botão “Instalar app” quando ele aparecer.
- No iPhone/Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.
- O Firebase Realtime Database continua sendo usado no caminho students.
- Sem internet, o painel exibe a interface e os últimos estudantes carregados no aparelho. Novas gravações exigem conexão com o Firebase.
