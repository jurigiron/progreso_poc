-- GRAIN: 1 fila por mes de creación del lead y canal. Calidad de datos del CRM.
-- Completo = zona, segmento y rango de presupuesto informados. Duplicado = lead cuyo contact_token ya apareció en un lead anterior.
CREATE OR REPLACE VIEW sem_crm_quality_monthly AS
SELECT l.created_month AS lead_month, l.channel_id, ch.is_digital,
       count(*) AS leads_count,
       count(*) FILTER (WHERE l.is_complete) AS complete_leads_count,
       count(*) FILTER (WHERE l.is_duplicate) AS duplicate_leads_count,
       safe_div(count(*) FILTER (WHERE l.is_complete), count(*)) AS complete_rate,
       safe_div(count(*) FILTER (WHERE l.is_duplicate), count(*)) AS duplicate_rate
FROM fct_lead l
JOIN dim_channel ch ON ch.channel_id = l.channel_id  -- N:1
GROUP BY l.created_month, l.channel_id, ch.is_digital;
