using CalculoMental.Domain.Aprendizaje;

namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Telemetría de un problema respondido: qué se le planteó, con cuánta ayuda, qué hizo y cómo quedó su dominio.
/// Solo la crea <see cref="SesionCalculo"/>, que le pone el orden.
/// </summary>
/// <param name="Orden">Posición dentro de la sesión, empezando en 1.</param>
/// <param name="Problema">Problema que se le planteó, con sus operandos.</param>
/// <param name="SkillId">Habilidad que practicaba.</param>
/// <param name="EstrategiaEsperada">Camino mental para el que se generó el problema.</param>
/// <param name="ApoyoVisual">Ayuda dibujada que tenía delante: acertar con ella no demuestra lo mismo que sin ella.</param>
/// <param name="Respuesta">Lo que tecleó, cuánto tardó y cuántas veces lo intentó.</param>
/// <param name="DominioDespues">P(Lt) de la habilidad una vez contada esta respuesta.</param>
/// <param name="RespondidoEn">Momento en que el servidor registró la respuesta.</param>
public sealed record IntentoCalculo(
    int Orden,
    Problema Problema,
    SkillId SkillId,
    Estrategia EstrategiaEsperada,
    NivelApoyoVisual ApoyoVisual,
    Respuesta Respuesta,
    double DominioDespues,
    DateTimeOffset RespondidoEn)
{
    public bool EsCorrecto => Respuesta.Valor == Problema.RespuestaCorrecta;

    /// <summary>La señal limpia para el BKT: a la segunda ya ha visto que la primera estaba mal.</summary>
    public bool EsCorrectoALaPrimera => EsCorrecto && Respuesta.Veces == 1;
}
