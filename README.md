# Cuadrante de servicio SC2N-MDEF

App web estática (GitHub Pages, https://sc2n-mdef.github.io/cuadrante/) para saber quién está de servicio SC2N-MDEF.

## Reglas que aplica
- 8 personas en rotación por orden de escalafón; cada servicio dura una semana completa, de **lunes a domingo**.
- La **reserva** de una semana es la persona que entra de servicio la semana siguiente.
- El **nombramiento** lo hacen los **dos más modernos del escalafón**.

## Privacidad
Los nombres y el cuadrante **no están en claro en este repositorio**. Están en `datos.enc.json`,
cifrados con AES-256-GCM y una clave derivada de la contraseña (PBKDF2-SHA256, 310.000 iteraciones).
La página pide la contraseña y descifra los datos en el propio navegador. Sin la contraseña,
el enlace solo muestra la pantalla de acceso.

## Gestionar servicios (permutas, sustituciones, ausencias)
Pie de página → **Gestionar servicios**:
- **Permuta**: dos compañeros se intercambian una semana de servicio.
- **Sustitución**: una semana concreta la hace otra persona.
- **Ausencia**: vacaciones, permisos, comisiones… La app avisa arriba si coincide con un servicio o una reserva.
- **Registro**: lista de cambios y ausencias, con opción de quitarlos.
- **Ajustes**: llave de GitHub, cambio de contraseña y edición avanzada (escalafón, fecha de referencia).

Los cambios se ven al momento en tu pantalla y aparece una barra amarilla para **Publicar**.
Al publicar, la app vuelve a cifrar los datos y guarda `datos.enc.json` en este repositorio;
GitHub Pages lo publica para todos en uno o dos minutos.

### Llave de GitHub (solo para quienes publican)
Crear en GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token:
- Repository access: *Only select repositories* → `cuadrante` (propietario: organización `sc2n-mdef`)
- Permissions → Repository permissions → **Contents: Read and write**

Se pega una vez en Ajustes y queda guardada solo en ese dispositivo.

Alternativa sin llave: Ajustes → Edición avanzada → *Descargar datos.enc.json* y subirlo a mano
(Add file → Upload files).
