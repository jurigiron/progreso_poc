-- GRAIN: 1 fila por mes de creación del lead (cohorte), canal y segmento de interés ('sin_dato' si falta).
-- Embudo por cohorte: cada columna *_count cuenta leads de la cohorte que alcanzaron el hito. Tasas: etapa n / etapa n-1; global = reserva / leads.
-- lead_to_reservation_days_sum / _count: días desde la creación hasta la reserva (suma / conteo).
CREATE OR REPLACE VIEW sem_crm_funnel_channel_monthly AS
SELECT l.created_month AS lead_month, l.channel_id, ch.is_digital, coalesce(l.segment, 'sin_dato') AS segment,
       count(*) AS leads_count,
       count(l.contacted_date) AS contacted_count,
       count(l.visit_date) AS visit_count,
       count(l.proposal_date) AS proposal_count,
       count(l.reservation_date) AS reservation_count,
       count(l.deed_date) AS deed_count,
       count(l.lost_date) AS lost_count,
       coalesce(sum(date_diff('day', l.created_date, l.reservation_date)), 0) AS lead_to_reservation_days_sum,
       count(l.reservation_date) AS lead_to_reservation_days_count,
       safe_div(count(l.contacted_date), count(*)) AS contact_rate,
       safe_div(count(l.visit_date), count(l.contacted_date)) AS visit_rate,
       safe_div(count(l.proposal_date), count(l.visit_date)) AS proposal_rate,
       safe_div(count(l.reservation_date), count(l.proposal_date)) AS reservation_rate,
       safe_div(count(l.deed_date), count(l.reservation_date)) AS deed_rate,
       safe_div(count(l.reservation_date), count(*)) AS global_reservation_rate,
       safe_div(count(l.lost_date), count(*)) AS lost_rate,
       safe_div(sum(date_diff('day', l.created_date, l.reservation_date)), count(l.reservation_date)) AS average_lead_to_reservation_days
FROM fct_lead l
JOIN dim_channel ch ON ch.channel_id = l.channel_id  -- N:1
GROUP BY l.created_month, l.channel_id, ch.is_digital, coalesce(l.segment, 'sin_dato');
