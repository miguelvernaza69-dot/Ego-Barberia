# EGO Barbería - primera versión

Aplicación inicial para registrar cortes y gastos con identidad visual negro piano + dorado.

## Requisitos
- Node.js LTS instalado
- Cuenta de GitHub

## Ejecutar en tu computador
1. Descomprime el proyecto.
2. Abre la carpeta `ego-barberia` en Visual Studio Code.
3. Abre Terminal > New Terminal.
4. Ejecuta `npm install`.
5. Ejecuta `npm run dev`.
6. Abre la dirección local que aparece en la terminal (normalmente http://localhost:5173).

## Códigos de demostración
- Miguel: `01`
- Carlos: `02`
- Diego: `03`
- Frank (administrador): `EGO01`

## Reglas de precios
- Miguel, Carlos y Diego: corte sencillo $30.000; corte con barba $40.000; reciben 50%.
- Frank: corte sencillo $35.000; corte con barba $50.000; recibe 100%.

## Importante antes de usar con datos reales
Esta primera entrega guarda los registros solamente en el navegador mediante localStorage. No sincroniza entre celulares ni es todavía un sistema seguro de producción. Los códigos son de demostración y no deben usarse como autenticación real. En la siguiente etapa conectaremos Supabase, configuraremos usuarios/PIN y políticas de seguridad para que cada barbero solo pueda ver sus datos y Frank pueda administrar todo.

## Subir a GitHub desde la página web
1. Entra a https://github.com y crea un repositorio llamado `ego-barberia`.
2. Déjalo como **Private** y no marques la opción de agregar README (el proyecto ya trae uno).
3. En el repositorio, selecciona **Add file > Upload files**.
4. Arrastra el contenido de esta carpeta (no la carpeta comprimida `.zip`) al área de carga.
5. Escribe el mensaje `Primera versión de EGO Barbería` y pulsa **Commit changes**.

## Variables de Supabase (para la siguiente etapa)
Cuando creemos el proyecto Supabase, copia `.env.example` como `.env.local` y completa:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

No subas `.env.local` a GitHub. Nunca compartas la clave `service_role`.
