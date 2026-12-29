-- GRAIN: 1 fila por mes de creación del lead (cohorte) y motivo de pérdida. Solo leads perdidos.
CREATE OR REPLACE VIEW sem_crm_loss_reasons_monthly AS
SELECT created_month AS lead_month, loss_reason, count(*) AS lost_count
FROM fct_lead
WHERE lost_date IS NOT NULL AND loss_reason IS NOT NULL
GROUP BY created_month, loss_reason;
