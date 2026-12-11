-- Generado para la importación al sistema nuevo. Solo lee: no modifica nada en SisGes.
SET NOCOUNT ON;
SELECT
  cl.CL_ID AS id_cliente,
  cl.CL_IDCON AS id,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(cl.CL_CODCLI)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS codigo,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(cl.CL_RAZSOC)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS razon_social,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(cl.CL_CUIT)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS cuit,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(iva.X_NOMIVALAR)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS iva,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(prod.X_NOMPROD)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS productor,
  cl.CL_ESTADO AS estado,
  CONVERT(varchar(10), cl.ADFECA, 23) AS alta,
  CONVERT(varchar(10), cl.ADFECB, 23) AS baja,
  CONVERT(varchar(10), cl.ADFECM, 23) AS modificacion
FROM CLIENTES cl
LEFT JOIN XX_IVA iva ON iva.X_IDIVA = cl.CL_IDIVA
LEFT JOIN XX_PRODUCTORES prod ON prod.X_IDPROD = cl.CL_IDPROD
ORDER BY cl.CL_IDCON, cl.CL_ID;
