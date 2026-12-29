-- GRAIN: 1 fila por mes de creación del lead (cohorte) y zona de interés ('sin_dato' si falta). Mismo embudo por cohorte que el de canal.
CREATE OR REPLACE VIEW sem_crm_funnel_zone_monthly AS
SELECT l.created_month AS lead_month, coalesce(l.zone_id, 'sin_dato') AS zone_id,
       count(*) AS leads_count,
       count(l.contacted_date) AS contacted_count,
       count(l.visit_date) AS visit_count,
       count(l.proposal_date) AS proposal_count,
       count(l.reservation_date) AS reservation_count,
       count(l.deed_date) AS deed_count,
       count(l.lost_date) AS lost_count,
       safe_div(count(l.contacted_date), count(*)) AS contact_rate,
       safe_div(count(l.visit_date), count(l.contacted_date)) AS visit_rate,
       safe_div(count(l.proposal_date), count(l.visit_date)) AS proposal_rate,
       safe_div(count(l.reservation_date), count(l.proposal_date)) AS reservation_rate,
       safe_div(count(l.deed_date), count(l.reservation_date)) AS deed_rate,
       safe_div(count(l.reservation_date), count(*)) AS global_reservation_rate,
       safe_div(count(l.lost_date), count(*)) AS lost_rate
FROM fct_lead l
GROUP BY l.created_month, coalesce(l.zone_id, 'sin_dato');
