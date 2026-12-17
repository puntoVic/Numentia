using System.ComponentModel.DataAnnotations;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Fugaces;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Motor;

// Contratos HTTP del motor. Están separados del dominio para poder cambiar uno sin romper el otro.

public sealed record SolicitudLote(
    TipoReto Reto,
    [Range(NivelDificultad.Minimo, NivelDificultad.Maximo)] int Nivel,
    [Range(1, MotorProblemas.MaximoPorLote)] int Cantidad = 5,
    [MaxLength(50)] IReadOnlyList<ResultadoDto>? Recientes = null,
    [MaxLength(MotorProblemas.MaximoPorLote * 2)] IReadOnlyList<ProblemaVistoDto>? Evitar = null);

/// <summary>Problema que el niño acaba de ver o tiene en cola: el motor no lo repite en el siguiente lote.</summary>
public sealed record ProblemaVistoDto(int A, Operador Operador, int B, Incognita Incognita)
{
    public HuellaProblema AHuella() => new(A, Operador, B, Incognita);
}

/// <param name="TiempoMs">Medido en la tablet con <c>performance.now()</c>.</param>
public sealed record ResultadoDto(
    [Range(NivelDificultad.Minimo, NivelDificultad.Maximo)] int Nivel,
    bool Correcto,
    [Range(0, 600_000)] int TiempoMs);

/// <param name="Cambio">Permite a la PWA celebrar una subida de nivel ("¡Nivel 3!").</param>
public sealed record RespuestaLote(int Nivel, CambioNivel Cambio, IReadOnlyList<ProblemaDto> Problemas);

public enum CambioNivel
{
    SeMantiene,
    Sube,
    Baja,
}

/// <summary>
/// Incluye la respuesta correcta a propósito: la tablet corrige al instante, sin ir a la red.
/// </summary>
public sealed record ProblemaDto(
    int A,
    Operador Operador,
    int B,
    int Resultado,
    Incognita Incognita,
    int Nivel,
    string Enunciado,
    int RespuestaCorrecta)
{
    public static ProblemaDto Desde(Problema problema)
    {
        ArgumentNullException.ThrowIfNull(problema);
        return new(problema.A, problema.Operador, problema.B, problema.Resultado, problema.Incognita,
            problema.Nivel.Valor, problema.Enunciado, problema.RespuestaCorrecta);
    }
}

// ── Números fugaces ──

public sealed record SolicitudPartidaFugaz(
    [Range(SerieFugaz.MinimoNumeros, SerieFugaz.MaximoNumeros)] int Cantidad,
    [Range(1, GeneradorSeriesFugaces.MaximoRondas)] int Rondas = 5);

/// <summary>
/// La partida entera de una vez: las rondas no dependen de las respuestas, así que la tablet
/// no espera a la red entre una ronda y la siguiente.
/// </summary>
public sealed record PartidaFugazDto(IReadOnlyList<SerieFugazDto> Rondas);

/// <param name="Suma">Incluida a propósito, como en <see cref="ProblemaDto"/>: la tablet corrige al instante.</param>
public sealed record SerieFugazDto(IReadOnlyList<int> Numeros, int Suma)
{
    public static SerieFugazDto Desde(SerieFugaz serie)
    {
        ArgumentNullException.ThrowIfNull(serie);
        return new([.. serie.Numeros], serie.Suma);
    }
}
