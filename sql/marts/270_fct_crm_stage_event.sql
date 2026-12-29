-- GRAIN: 1 fila por cambio de etapa válido (event_id). days_in_stage = días hasta el siguiente evento del mismo lead (nulo en el último).
CREATE OR REPLACE TABLE fct_crm_stage_event AS
SELECT
    event_id,
    lead_id,
    event_date,
    CAST(date_trunc('month', event_date) AS DATE) AS event_month,
    stage,
    loss_reason,
    date_diff('day', event_date, lead(event_date) OVER (
        PARTITION BY lead_id ORDER BY list_position(['nuevo','contactado','visita','propuesta','reserva','escritura','perdido'], stage), event_date)
    ) AS days_in_stage
FROM stg_crm_stage_events
WHERE is_valid
ORDER BY event_id;
