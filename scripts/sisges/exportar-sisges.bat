@echo off
REM ---------------------------------------------------------------------------
REM Exporta de SisGes los datos de contactos para importarlos al sistema nuevo.
REM Solo LEE la base: no modifica nada en SisGes.
REM Se corre en el servidor donde esta SQL Server, con un usuario de Windows
REM que tenga acceso a la base. Deja 4 archivos .txt en la carpeta "exportacion".
REM Esos archivos tienen datos de clientes: NO mandarlos por mail ni subirlos a
REM GitHub. Se copian directo a la maquina del sistema nuevo.
REM ---------------------------------------------------------------------------

REM Nombre del servidor SQL (un punto = esta misma maquina; si es una instancia
REM con nombre, por ejemplo .\SQLEXPRESS) y nombre de la base.
set SERVIDOR=.
set BASE=SISGES

cd /d "%~dp0"
if not exist exportacion mkdir exportacion

for %%T in (contactos clientes actividades movimientos) do (
  echo Exportando %%T...
  sqlcmd -S %SERVIDOR% -d %BASE% -E -i %%T.sql -o exportacion\%%T.txt -s"|" -W -f o:65001
  if errorlevel 1 (
    echo ERROR exportando %%T. Revisar SERVIDOR y BASE al principio de este archivo.
    pause
    exit /b 1
  )
)
echo.
echo Listo. Los archivos estan en la carpeta "exportacion".
pause
