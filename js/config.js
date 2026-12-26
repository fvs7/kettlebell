// Regras do app (não são critério clínico). Ajuste aqui se quiser.
export const CONFIG = {
  VERSAO: '2.2.0',
  DOR_ADAPTAR_MAX: 3,      // dor 1..3 → sugerir versão mais fácil
  DOR_PULAR: 4,            // dor >= 4 (ou dor aumentando) → pular o exercício no resto do treino
  SESSOES_SEM_DOR: 2,      // progressão travada até N sessões seguidas sem dor naquele exercício
  DESCANSO_PADRAO: 75,     // segundos entre exercícios alternados
  AVISO_DESCANSO: 10,      // bip curto faltando N segundos
  BACKUP_DIAS: 14,         // lembrar de exportar backup depois de N dias
  SWING_SEMANAS: 3,        // semanas mínimas antes de liberar o swing
  SESSAO_ATIVA_HORAS: 4,   // depois disso, um treino aberto não é mais oferecido para continuar
};
