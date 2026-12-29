-- GRAIN: 1 fila por lead válido (lead_id), con las fechas de hito del recorrido (pivote de sus eventos válidos de staging).
-- Sin datos personales: contact_token es un token sintético opaco usado solo para detectar duplicados.
CREATE OR REPLACE TABLE fct_lead AS
SELECT
    l.lead_id,
    l.created_date,
    CAST(date_trunc('month', l.created_date) AS DATE) AS created_month,
    l.channel_id,
    l.zone_id,
    l.segment,
    l.budget_range,
    l.contact_token,
    (l.zone_id IS NOT NULL AND l.segment IS NOT NULL AND l.budget_range IS NOT NULL) AS is_complete,
    row_number() OVER (PARTITION BY l.contact_token ORDER BY l.created_date, l.lead_id) > 1 AS is_duplicate,
    e.contacted_date, e.visit_date, e.proposal_date, e.reservation_date, e.deed_date, e.lost_date, e.loss_reason
FROM stg_leads l
LEFT JOIN (  -- 1 fila por lead: los eventos se pivotean antes de unir (N:1 hacia el lead)
    SELECT lead_id,
           min(event_date) FILTER (WHERE stage = 'contactado') AS contacted_date,
           min(event_date) FILTER (WHERE stage = 'visita') AS visit_date,
           min(event_date) FILTER (WHERE stage = 'propuesta') AS proposal_date,
           min(event_date) FILTER (WHERE stage = 'reserva') AS reservation_date,
           min(event_date) FILTER (WHERE stage = 'escritura') AS deed_date,
           min(event_date) FILTER (WHERE stage = 'perdido') AS lost_date,
           min(loss_reason) FILTER (WHERE stage = 'perdido') AS loss_reason
    FROM stg_crm_stage_events WHERE is_valid GROUP BY lead_id
) e ON e.lead_id = l.lead_id
WHERE l.is_valid
ORDER BY l.lead_id;
