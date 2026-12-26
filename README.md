# App financeiro

Registro de gastos e ganhos feito para dar menos trabalho que uma planilha: cada lançamento é uma linha de texto.

```text
35 ifood ontem crédito
+3000 salário
1200 notebook 10x crédito nubank
200 reserva viagem
```

Comecei este app para uso próprio e hoje ele está hospedado, para mim e para as pessoas que eu convido.

## O que faz

- Entende valor, descrição, data e forma de pagamento a partir do texto
- Mostra o mês com totais, filtros, correção e exclusão
- Escolhe a categoria pela descrição e aprende com as correções
- Controla cartões, faturas e compras parceladas
- Guarda reservas com meta
- Traz resumos e gráficos por mês e por ano
- Tem login com Google, acesso só por convite e tema claro ou escuro

## Tecnologias

| Parte | Escolha |
|---|---|
| Interface | React, TypeScript e Vite |
| Servidor | Node, TypeScript e Express |
| Banco | PostgreSQL (Neon); PGlite em memória no desenvolvimento |
| Login | Better Auth com Google |
| Testes e publicação | Vitest, GitHub Actions e Vercel |

## Decisões do projeto

- **Dinheiro em centavos inteiros**, para não haver erro de arredondamento.
- **Valor, descrição e pagamento são cifrados** antes de ir para o banco. Por isso as somas sobre eles são feitas no servidor, e não em SQL.
- **Cada pessoa só vê os próprios dados**, e há testes para isso.
- **O desenvolvimento nunca usa o banco de produção:** no PC o banco fica na memória e é apagado ao fechar.
- **A categorização não usa serviço externo:** nenhuma descrição sai do servidor.

## Testes e publicação

Escrevi testes com Vitest, inclusive para garantir que uma pessoa não veja os dados de outra. A cada envio à `main`, eles rodam e, se passarem, o app é publicado na Vercel.

## Uso

Este é um projeto pessoal, e o código está aqui como portfólio. Não autorizo copiar, instalar ou publicar o app por conta própria. Todos os direitos reservados.

O acesso é só por convite: dá para pedir na própria tela de entrada do app, e eu respondo.
