# Cuadrante de servicio SC2N-MDEF

App web estática (GitHub Pages) para saber quién está de servicio SC2N-MDEF.

## Reglas que aplica
- 8 personas en rotación por orden de escalafón; cada servicio dura una semana completa, de **lunes a domingo**.
- La **reserva** de una semana es la persona que entra de servicio la semana siguiente.
- El **nombramiento** lo hacen los **dos más modernos del escalafón**.

## Privacidad
Los nombres y el cuadrante **no están en claro en este repositorio**. Están en `datos.enc.json`,
cifrados con AES-256-GCM y una clave derivada de la contraseña (PBKDF2-SHA256, 310.000 iteraciones).
La página pide la contraseña y descifra los datos en el propio navegador. Sin la contraseña,
el enlace solo muestra la pantalla de acceso.

## Cómo actualizar los datos (escalafón, permutas, contraseña)
1. Entra en la app y pulsa **Gestionar datos** (pie de página).
2. Edita el JSON: `escalafon` (de más antiguo a más moderno), `fechaInicio` + `primeroDeServicio`
   (quién entra ese lunes), `cambios` (permutas puntuales; la reserva se recalcula sola).
3. Escribe la contraseña (la misma u otra nueva) y pulsa **Generar datos.enc.json**.
4. En GitHub: **Add file → Upload files**, sube el archivo descargado sustituyendo al actual y confirma.

Alternativa por consola: `node herramientas/cifrar.js datos.json "contraseña" > datos.enc.json`
(no subas nunca `datos.json`).

## Funciones
- Quién está de servicio y de reserva hoy, y cuándo es el relevo.
- Cuadrante de 8 a 52 semanas, filtrable por persona.
- Exportar a calendario (.ics) los servicios de una persona o de todos.
- Imprimir el cuadrante.
