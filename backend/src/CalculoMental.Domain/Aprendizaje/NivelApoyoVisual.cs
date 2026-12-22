namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Cuánta ayuda dibujada (marco de 10, rekenrek) acompaña al problema. Se retira poco a poco
/// según crece el dominio: es el paso de lo concreto a lo abstracto del modelo CRA.
/// </summary>
public enum NivelApoyoVisual
{
    Completo,
    Semitransparente,
    Abstracto, // solo números
}
