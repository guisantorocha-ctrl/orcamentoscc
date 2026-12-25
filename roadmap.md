# CRM Comercial

## Configurações operacionais
- [x] Etapa 1: página dedicada; empresa, endereço, contatos, depósito, Pix e dados bancários; ajustes anteriores preservados.
- [x] Etapa 2a: fatura imprimível, dados da empresa, Pix com valor da fatura, cópia e WhatsApp; identificação em contratos não assinados.
- [x] Etapa 2b: cópias assinadas impressas e resumo WhatsApp a partir do conteúdo aceito; ausência da versão bloqueia saída. Verificados com alterações operacionais simuladas e PDF.
- [x] Etapa 3a: seção de regras sugeridas com salvamento isolado e validações; sem alterar cobranças.
- [x] Etapa 3b: tolerância congelada no horário de emissão das novas locações; devolução com horário de Brasília, prévia e cobrança verificadas, contratos antigos preservados.
- [ ] Etapa 3c: multa, juros, limpeza e caução permanecem sugestões — aplicação depende dos critérios de cobrança da locadora.
- [x] Etapa 4: cláusulas e promissória editáveis, variáveis, prévia e restauração; modelo congelado na emissão, inclusive por orçamento; impressão e assinatura verificadas.
- [x] Etapa 5: logística, frete estimado em linha reta depósito–obra (editável), janelas e exigências congeladas do motorista; 122 testes e telas com respostas simuladas verificados.
- [ ] Etapa 5b: validar criação e conclusão real de uma ordem com GPS/fotos configurados, em operação autorizada.
- [x] Etapa 6: seis modelos operacionais com prévia/restauração, antecedência dos avisos em Brasília, sino/Central/contratos a vencer e envio manual ao cliente; 140 testes e navegador com respostas simuladas verificados. Sem disparos automáticos.

- [x] Pipeline com dez etapas, movimentação e persistência após recarregar.
- [x] Agenda em lista/calendário, resultado obrigatório e reagendamento persistente.
- [x] Fluxo autenticado: cadastro, etapa, contato, agenda e prioridade IA salva na ficha; registros temporários removidos.
- [x] Agente IA implementado: busca real por cidade/segmento, justificativa, equipamentos do catálogo e destaque no mapa.
- [x] Todos os segmentos por padrão, classificação individual e limite de 20 empresas sem duplicatas.
- [ ] Validar busca real e pinos do Google Maps na origem publicada autorizada — chamadas Maps não são suportadas no ambiente de testes.

## Próximas entregas por etapas
- [ ] Relatórios e recuperação: indicadores por período, ranking de locações, funil, clientes inativos, WhatsApp manual e CSV; validar cálculos e permissões.
- Captação, importação CSV e mensagens comerciais.
- Revisar acesso por unidade e responsáveis quando houver vínculo de usuários com unidades.
- [ ] Fase 4: Pix/boleto via Mercado Pago (aguardando conexão da conta)
- [ ] Fase 4: assinatura digital via ZapSign (aguardando token da conta)
- [x] SaaS etapas 1-4: empresas, teste grátis, Pix manual, painel da plataforma, cadastro "Teste grátis"
- [ ] SaaS etapa 5: página pública de vendas

## Cadastro digital de clientes
- [x] Link geral por login da loja, envio WhatsApp e QR Code.
- [x] Cadastro público PF/PJ com documentos opcionais e consentimento.
- [x] Recebimento privado, análise e identificação dos cadastros digitais.
- [ ] Testes de envio, persistência e conferência autenticada.

## Operação diária da locadora
- [x] Datas automáticas por período (mensal = 30 dias) e tela dedicada de renovações.
- [x] Fase 1: Rota do motorista — entregas/retiradas do dia, ordem mais curta, ajuste manual e abertura no Maps.
- [x] Fase 2: Cobrança automática de dias de atraso na devolução.
- [x] Fase 3: Patrimônio / nº de série por unidade de equipamento.
- [x] Fase 4: Troca rápida de equipamento com defeito (envia o antigo para manutenção).
- [x] Fase 6: Solicitações de retirada/entrega, perfil motorista e app do motorista (GPS, fotos, assinatura, termo em PDF).
- [ ] Fase 6b: dar baixa automática na devolução a partir da retirada concluída.
- [ ] Fase 5: Disponibilidade por data futura e fechamento de caixa diário.
