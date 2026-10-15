# Fluxo de desenvolvimento

## Branches

- `main`: versão estável e pronta para entrega. Não receber commits diretos.
- `dev`: branch de integração do trabalho do grupo. As funcionalidades concluídas entram aqui antes de seguir para `main`.
- `feature/<modulo>-<resumo>`: branch temporária para uma funcionalidade, criada a partir de `dev`. Exemplo: `feature/comandas-abertura`.
- `fix/<modulo>-<resumo>`: branch temporária para corrigir um erro. Exemplo: `fix/pedidos-status`.

## Rotina para uma tarefa

```bash
# começar na integração atual
git switch dev
git pull

# criar uma tarefa
git switch -c feature/comandas-abertura

# depois de alterar e testar os arquivos
git add caminho/do/arquivo
git commit -m "feat(comandas): cria abertura de comanda"
git push -u origin feature/comandas-abertura
```

Abra uma Pull Request da sua branch para `dev`. Outra pessoa do grupo deve revisar a alteração antes da integração. Ao final de uma sprint ou quando a versão estiver estável, abra uma Pull Request de `dev` para `main`.

## Padrão de commits

As mensagens devem ser curtas, específicas e escritas em português. Usem o formato:

```text
tipo(área): descrição da alteração
```

Tipos recomendados:

- `feat`: nova funcionalidade — `feat(cardapio): cadastra item do cardápio`;
- `fix`: correção — `fix(reservas): impede sobreposição de horário`;
- `docs`: documentação — `docs: atualiza regras de negócio`;
- `style`: CSS, HTML ou aparência sem mudança de regra — `style(login): ajusta contraste do formulário`;
- `refactor`: reorganização sem alterar o comportamento — `refactor(pedidos): separa validações`;
- `chore`: configuração e manutenção — `chore(docker): atualiza imagem do PHP`.

Não inclua senhas, `.env`, dados reais de clientes ou dumps do banco nos commits.
