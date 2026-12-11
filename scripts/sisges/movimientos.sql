-- Generado para la importación al sistema nuevo. Solo lee: no modifica nada en SisGes.
SET NOCOUNT ON;
-- Cantidad de órdenes por contacto y fecha de la última, como anunciante, agencia y suscriptor.
SELECT OP_IDCON AS id, 'ANUNCIANTE' AS tipo, COUNT(*) AS cantidad, CONVERT(varchar(10), MAX(ADFECA), 23) AS ultima
FROM ORDENPUBLI GROUP BY OP_IDCON
UNION ALL
SELECT OP_IDAGE, 'AGENCIA', COUNT(*), CONVERT(varchar(10), MAX(ADFECA), 23)
FROM ORDENPUBLI WHERE OP_IDAGE IS NOT NULL AND OP_IDAGE <> 0 GROUP BY OP_IDAGE
UNION ALL
SELECT OS_IDCON, 'SUSCRIPTOR', COUNT(*), CONVERT(varchar(10), MAX(ADFECA), 23)
FROM ORDENSUSC GROUP BY OS_IDCON
ORDER BY 1, 2;
