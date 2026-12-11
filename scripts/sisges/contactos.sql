-- Generado para la importación al sistema nuevo. Solo lee: no modifica nada en SisGes.
SET NOCOUNT ON;
SELECT
  c.C_IDCON AS id,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_RAZSOC)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS razon_social,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_TITU1)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS titular,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(pre.X_NOMPREFIJO)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS prefijo,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(car.X_NOMCARGO)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS cargo,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_DOM)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS domicilio,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_CP)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS cp,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(loc.X_NOMLOCA)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS localidad,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ciu.X_NOMCIUDAD)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS ciudad,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(prov.X_NOMPROV)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS provincia,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_TEL)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS telefono,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_EMAIL)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS email,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_FE_MAIL)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS email_factura,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_WEB)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS web,
  REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(c.C_OBSGRA)), '|', '/'), CHAR(13), ' '), CHAR(10), ' ') AS observaciones,
  CONVERT(varchar(10), c.ADFECA, 23) AS alta,
  CONVERT(varchar(10), c.ADFECB, 23) AS baja
FROM CONTACTOS c
LEFT JOIN XX_PREFIJOS pre ON pre.X_IDPREFIJO = c.C_IDPRETIT1
LEFT JOIN XX_CARGOS car ON car.X_IDCARGO = c.C_IDCARTIT1
LEFT JOIN XX_LOCALIDADES loc ON loc.X_IDLOCA = c.C_IDLOCA
LEFT JOIN XX_CIUDADES ciu ON ciu.X_IDCIUDAD = c.C_IDCIUD
LEFT JOIN XX_PROVINCIAS prov ON prov.X_IDPROV = c.C_IDPROV
ORDER BY c.C_IDCON;
