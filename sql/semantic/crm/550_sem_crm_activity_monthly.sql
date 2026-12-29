-- GRAIN: 1 fila por mes del evento y etapa. Actividad comercial y tiempo en etapa (días hasta el siguiente evento del lead).
-- average_days_in_stage = suma / conteo de eventos con siguiente evento.
CREATE OR REPLACE VIEW sem_crm_activity_monthly AS
SELECT event_month, stage, count(*) AS events_count,
       coalesce(sum(days_in_stage), 0) AS days_in_stage_sum,
       count(days_in_stage) AS days_in_stage_count,
       safe_div(sum(days_in_stage), count(days_in_stage)) AS average_days_in_stage
FROM fct_crm_stage_event
GROUP BY event_month, stage;
