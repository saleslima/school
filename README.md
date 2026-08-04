# Painel de Acompanhamento Individual

Sistema responsivo em HTML, CSS e JavaScript com:

- Brasão do Estado de São Paulo à esquerda e logotipo da escola à direita.
- Cabeçalho institucional da E.E. José Camilo de Andrade.
- Cadastro de nome, série, matéria, nível e observação.
- Pesquisa por nome ou série.
- Resultado da pesquisa com **Editar**, **Excluir** e **Salvar**.
- Gráficos por nível e por matéria.
- Temas Dia, Noite e Neon.
- Impressão / geração de PDF.
- Sincronização com Firebase Realtime Database no caminho `students`.

## Firebase configurado

Projeto: `mota-71fa7`

URL usada no código:

`https://mota-71fa7-default-rtdb.firebaseio.com`

Caso o Realtime Database tenha sido criado em outra região, substitua `databaseURL` em `app.js` pela URL exibida no Console do Firebase.

## Como executar

Hospede os arquivos em um servidor web, Firebase Hosting ou servidor local. Exemplo:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000`.

O projeto não inclui autenticação. As regras do Realtime Database precisam permitir as operações necessárias ou ser adaptadas para usuários autenticados antes do uso em produção.


## Impressão / PDF

A impressão gera uma tabela apenas com Nome, Série, Matéria, Nível e Observação. Observações com mais de 300 caracteres são cortadas após o 300º caractere e recebem `...`. A pesquisa e os filtros ativos definem quais estudantes entram no relatório; sem pesquisa, entram todos os registros compatíveis com os filtros.

- Impressão com observação limitada a 300 caracteres, linhas de altura fixa e bordas fechadas.
