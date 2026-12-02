# Olimpio Kanban

Quadro kanban para organizar rotinas de desenvolvimento de sistemas: projetos, sprints, cards com subtarefas, comentários, etiquetas e prazos. Projeto pessoal, feito para rodar numa VM própria.

- **Sem dependências**: front-end em HTML, CSS e JavaScript puros; servidor em Node.js usando só módulos nativos (`node:http`, `node:sqlite`, `node:crypto`). Não há `npm install`, build nem framework.
- **Um processo, um arquivo de banco**: o servidor entrega o site e a API; os dados ficam num único arquivo SQLite.
- **Multiusuário com login**: senhas com hash `scrypt`, sessão em cookie `HttpOnly`/`SameSite=Strict`, administradores gerenciam os usuários.

## Funcionalidades

- Quadro com colunas configuráveis: arrastar cards e colunas, renomear (duplo clique), cor, marcar qual coluna conta como "concluído", excluir coluna vazia.
- Agrupamento alternativo por prazo (Hoje, Amanhã, Mais adiante, Sem prazo, Concluídos); arrastar entre esses grupos ajusta a data de entrega.
- Card com título, descrição, responsáveis, etiquetas, datas de início e entrega, estimativa em horas, link (PR, issue, documento), capa colorida, projeto e sprint.
- Subtarefas por card (status, responsáveis, datas, data de conclusão automática) com barra de progresso e contador no card.
- Comentários: editar só o autor; excluir o autor ou um administrador.
- Menu rápido do card (lápis ou clique direito): etiquetas, responsáveis, projeto e sprint, capa, datas, mover, copiar (com ou sem subtarefas), copiar link, arquivar.
- Arquivados: restaurar ou excluir de vez.
- Visão em lista e filtros por projeto, sprint, status, etiqueta, responsável e busca por texto.
- Página de projetos e sprints com progresso de cada sprint e atalho para ver a sprint no quadro.
- Tema escuro e claro, link direto para card (`#/card/ID`).

## Requisitos

- Node.js **22.13 ou mais novo** (recomendado: a versão LTS atual). Confira com `node --version`.
- Nada mais. O SQLite vem embutido no Node.

## Rodar localmente

```bash
git clone https://github.com/OlimpioV/olimpio-kanban.git
```

```bash
cd olimpio-kanban
```

```bash
node server.js criar-admin
```

```bash
node server.js
```

Abra `http://127.0.0.1:8080` e entre com o administrador criado. O banco fica em `dados/kanban.db` (a pasta é criada sozinha e está no `.gitignore`).

## Configuração (variáveis de ambiente)

| Variável | Padrão | Para que serve |
|----------|--------|----------------|
| `PORTA` | `8080` | Porta HTTP |
| `HOST` | `127.0.0.1` | Interface de rede. Deixe `127.0.0.1` atrás de um proxy reverso; use `0.0.0.0` só em rede confiável |
| `DB_ARQUIVO` | `dados/kanban.db` | Caminho do arquivo SQLite |
| `COOKIE_SEGURO` | (vazio) | `1` adiciona `Secure` ao cookie. Ligue quando o acesso for por HTTPS |
| `SESSAO_DIAS` | `14` | Validade da sessão |

## Publicar numa VM (Linux)

Roteiro testado com Ubuntu/Debian. Ajuste usuário e caminhos.

1. Instale o Node.js LTS (pelo [site oficial](https://nodejs.org/) ou NodeSource) e crie um usuário de sistema:

```bash
sudo useradd --system --create-home --home-dir /opt/olimpio-kanban kanban
```

2. Copie o projeto para `/opt/olimpio-kanban` (git clone) e crie o primeiro administrador:

```bash
sudo -u kanban node /opt/olimpio-kanban/server.js criar-admin
```

3. Serviço systemd em `/etc/systemd/system/olimpio-kanban.service` (modelo em `deploy/olimpio-kanban.service`):

```bash
sudo cp /opt/olimpio-kanban/deploy/olimpio-kanban.service /etc/systemd/system/
```

```bash
sudo systemctl enable --now olimpio-kanban
```

4. HTTPS com proxy reverso. O mais simples é o [Caddy](https://caddyserver.com/), que emite o certificado sozinho. Modelo em `deploy/Caddyfile`; troque o domínio e rode `sudo systemctl reload caddy`. Com HTTPS ativo, mantenha `COOKIE_SEGURO=1` no serviço.

5. Firewall: libere só 80/443 (e SSH). A porta 8080 fica presa ao `127.0.0.1`.

### Backup

Cópia consistente com o servidor ligado:

```bash
node server.js backup /caminho/backup-$(date +%F).db
```

Para restaurar, pare o serviço, substitua `dados/kanban.db` pelo arquivo de backup e inicie de novo. Um `cron` diário com esse comando, mais uma cópia para fora da VM, cobre o básico.

### Atualizar

```bash
cd /opt/olimpio-kanban && sudo -u kanban git pull && sudo systemctl restart olimpio-kanban
```

## Estrutura

```
server.js            servidor HTTP, API REST, sessão, validação e linha de comando
schema.sql           tabelas do SQLite (rodado a cada início, só cria o que falta)
public/
  index.html         página única
  css/estilos.css    todo o CSS, com paleta --tk-* para os temas escuro e claro
  js/config.js       estado global e utilitários (escHTML, datas, toast, diálogos)
  js/api.js          chamadas à API e atualização do estado local
  js/ui.js           ícones, cabeçalho, barra de filtros, regras de card e subtarefa
  js/kanban.js       quadro, arrastar e soltar, colunas, menu do card, arquivados, lista
  js/tarefas.js      subtarefas (coluna direita do card)
  js/modal.js        modal do card e comentários
  js/paginas.js      projetos e sprints, etiquetas, usuários, meu perfil
  js/app.js          login, carga inicial e rotas por hash
deploy/              modelos de systemd e Caddy
```

## API

Todas as rotas ficam em `/api`, recebem e devolvem JSON e exigem sessão (exceto `login`). Toda chamada que altera dados precisa do cabeçalho `X-Requested-With: kanban` (proteção contra CSRF).

| Método e rota | O que faz |
|---------------|-----------|
| `POST /api/login` · `POST /api/logout` · `GET /api/sessao` | Sessão |
| `PUT /api/meu-perfil` · `POST /api/minha-senha` | Dados e senha do próprio usuário |
| `GET /api/dados` | Carga inicial (usuários, colunas, etiquetas, projetos, sprints, cards, subtarefas, comentários) |
| `PUT /api/config/colunas` · `PUT /api/config/etiquetas` | Configurações globais |
| `PUT/DELETE /api/projetos/:id` · `PUT/DELETE /api/sprints/:id` | Projetos e sprints |
| `PUT/DELETE /api/cards/:id` · `POST /api/cards/lote` | Cards (o lote é usado ao reordenar) |
| `PUT/DELETE /api/tarefas/:id` | Subtarefas |
| `POST /api/comentarios` · `PUT/DELETE /api/comentarios/:id` | Comentários |
| `POST /api/usuarios` · `PUT /api/usuarios/:id` | Usuários (só administrador) |

## Origem

Extraído e adaptado do módulo de kanban de um sistema interno de controle de demandas. O código foi reescrito para ser independente: sem marca, sem dados nem integrações do sistema original.
