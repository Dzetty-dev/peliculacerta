# Ajustar o Película Certa para celular

## Problema
No celular, os botões do topo (Aprovações, Entrar / Cadastrar, Restaurar, Novo modelo) ficam espremidos em uma única linha, saem da tela ou se sobrepõem ao nome do app. A caixa de conversa também usa uma altura fixa que não considera o topo maior no celular.

## O que vai mudar
1. **Topo da página**
   - Logo e nome ficam à esquerda, sem quebrar nem empurrar os botões.
   - No celular, os botões ficam em uma segunda linha, com largura igual, ou só com ícone (Restaurar, Aprovações), mantendo "Novo modelo" e "Entrar" legíveis.
   - Áreas de toque com pelo menos 44px.
2. **Caixa de conversa**
   - Ocupa a altura real da tela no celular, sem bordas arredondadas sobrando nem rolagem dupla.
   - Campo de digitação e botão Enviar sempre visíveis, mesmo com o teclado aberto.
   - Cartões de resultado e etiquetas de marca quebram linha sem cortar texto.
3. **Janelas de detalhes e de cadastro**
   - Continuam com rolagem interna e botão Fechar fixo; botões Editar/Excluir e Cancelar/Salvar ocupam a largura toda no celular.
4. **Telas de cadastro/login e aprovações**
   - Revisar espaçamentos e botões para caberem em telas de 360px.

## Verificação
Testar em larguras de celular (360px e 390px) e no computador: topo, busca "iphone 13", abrir um resultado, abrir "Novo modelo" e a tela de cadastro.

## Detalhes técnicos
- Header: `grid grid-cols-[minmax(0,1fr)_auto]` no mobile, `sm:flex`; `min-w-0`, `shrink-0`, `truncate`.
- Chat: `h-[calc(100dvh-...)]` ajustado por breakpoint, `px-0 sm:px-4` e `rounded-none sm:rounded-3xl` no mobile.
- Overlay compartilhado permanece como está (regra do projeto).
