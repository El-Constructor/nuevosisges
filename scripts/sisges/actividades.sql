-- Generado para la importación al sistema nuevo. Solo lee: no modifica nada en SisGes.
SET NOCOUNT ON;
SELECT
  ca.CA_IDCON AS id,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ap.X_NOMACTP)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS primaria,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(acs.X_NOMACTS)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS secundaria
FROM CONTACTOS_ACT ca
LEFT JOIN XX_ACTIVIDADES_PRI ap ON ap.X_IDACTP = ca.CA_IDACTP
LEFT JOIN XX_ACTIVIDADES_SEC acs ON acs.X_IDACTS = ca.CA_IDACTS
ORDER BY ca.CA_IDCON;
