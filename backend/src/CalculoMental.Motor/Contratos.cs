using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Fugaces;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Motor;

// Contratos HTTP del motor. Están separados del dominio para poder cambiar uno sin romper el otro.

/// <param name="Reto">Reto que se practica.</param>
/// <param name="Nivel">Nivel actual, o nulo la primera vez que juega a este reto.</param>
/// <param name="Cantidad">Cuántos problemas generar.</param>
/// <param name="Recientes">
/// Respuestas que <paramref name="Dominio"/> todavía no incluye. Una versión de la app que no mande dominio
/// repite aquí sus últimas respuestas: el dominio se calcula entonces solo con ellas.
/// </param>
/// <param name="Evitar">Problemas que no se deben repetir.</param>
/// <param name="Dominio">Lo que la tablet tiene guardado de cada habilidad: el servidor no guarda nada.</param>
public sealed record SolicitudLote(
    TipoReto Reto,
    [Range(NivelDificultad.Minimo, NivelDificultad.Maximo)] int? Nivel = null,
    [Range(1, MotorProblemas.MaximoPorLote)] int Cantidad = 5,
    [MaxLength(50)] IReadOnlyList<ResultadoDto>? Recientes = null,
    [MaxLength(MotorProblemas.MaximoPorLote * 2)] IReadOnlyList<ProblemaVistoDto>? Evitar = null,
    [MaxLength(200)] IReadOnlyList<DominioDto>? Dominio = null);

/// <summary>Cuánto domina el niño una habilidad. La tablet lo guarda tal cual y lo devuelve en la siguiente solicitud.</summary>
public sealed record DominioDto(
    string Habilidad,
    [Range(0.0, 1.0)] double Probabilidad,
    [Range(1, int.MaxValue)] int Respuestas,
    DateTimeOffset PracticadaEn)
{
    public static DominioDto Desde(SkillMastery estado)
    {
        ArgumentNullException.ThrowIfNull(estado);
        return new(estado.SkillId.Valor, estado.Dominio, estado.Respuestas, estado.PracticadaEn!.Value);
    }
}

/// <summary>Problema que el niño acaba de ver o tiene en cola: el motor no lo repite en el siguiente lote.</summary>
public sealed record ProblemaVistoDto(int A, Operador Operador, int B, Incognita Incognita, OtroLadoDto? OtroLado = null)
{
    public HuellaProblema AHuella() => new(A, Operador, B, Incognita, OtroLado?.AOtroLado());
}

/// <summary>La cuenta que se ve en lugar del resultado: en 8 + 5 = 10 + ?, la de 8 y 5. En un duelo, la segunda carta; un número solo lleva <c>B</c> = 0.</summary>
public sealed record OtroLadoDto(int A, Operador Operador, int B)
{
    public static OtroLadoDto? Desde(OtroLado? otroLado) =>
        otroLado is null ? null : new(otroLado.A, otroLado.Operador, otroLado.B);

    public OtroLado AOtroLado() => new(A, Operador, B);
}

/// <param name="Nivel">Nivel del problema respondido.</param>
/// <param name="Correcto">Si acertó a la primera.</param>
/// <param name="TiempoMs">
/// Medido en la tablet con <c>performance.now()</c>. Sin máximo: si el niño deja un ejercicio a medias media hora,
/// rechazarlo bloquearía el reto, porque la tablet vuelve a mandar esa respuesta en cada solicitud.
/// </param>
/// <param name="RespondidoEn">Cuándo respondió, según la tablet. Las versiones anteriores de la app no lo mandan.</param>
public sealed record ResultadoDto(
    [Range(NivelDificultad.Minimo, NivelDificultad.Maximo)] int Nivel,
    bool Correcto,
    [Range(0, int.MaxValue)] int TiempoMs,
    DateTimeOffset? RespondidoEn = null)
{
    public RespuestaNueva ARespuesta() => new(new NivelDificultad(Nivel), Correcto, TimeSpan.FromMilliseconds(TiempoMs), RespondidoEn);
}

/// <param name="Nivel">Nivel de estos problemas.</param>
/// <param name="Cambio">Permite a la PWA celebrar una subida de nivel ("¡Nivel 3!").</param>
/// <param name="Problemas">Los problemas del lote.</param>
/// <param name="Apoyo">Cuánto dibujo acompaña a estos problemas antes de responder.</param>
/// <param name="Dominio">Solo las habilidades que han cambiado: sustituyen a las que la tablet tenía guardadas.</param>
public sealed record RespuestaLote(
    int Nivel,
    CambioNivel Cambio,
    IReadOnlyList<ProblemaDto> Problemas,
    NivelApoyoVisual Apoyo,
    IReadOnlyList<DominioDto> Dominio);

public enum CambioNivel
{
    SeMantiene,
    Sube,
    Baja,
}

/// <summary>
/// Incluye la respuesta correcta a propósito: la tablet corrige al instante, sin ir a la red.
/// <c>OtroLado</c> solo se manda cuando lo hay.
/// </summary>
public sealed record ProblemaDto(
    int A,
    Operador Operador,
    int B,
    int Resultado,
    Incognita Incognita,
    int Nivel,
    string Enunciado,
    int RespuestaCorrecta,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] OtroLadoDto? OtroLado = null)
{
    public static ProblemaDto Desde(Problema problema)
    {
        ArgumentNullException.ThrowIfNull(problema);
        return new(problema.A, problema.Operador, problema.B, problema.Resultado, problema.Incognita,
            problema.Nivel.Valor, problema.Enunciado, problema.RespuestaCorrecta, OtroLadoDto.Desde(problema.OtroLado));
    }
}

// ── Misión de hoy ──

/// <summary>
/// La misión solo lee el progreso: no devuelve dominio ni da por contada ninguna respuesta. Las que el niño dé en ella
/// se quedan en la tablet, y las cuenta el lote de su reto como a todas las demás.
/// </summary>
/// <param name="Retos">Los retos a los que ha jugado: los ejercicios solo salen de ellos.</param>
/// <param name="Dominio">Lo que la tablet tiene guardado de cada habilidad.</param>
public sealed record SolicitudMision(
    [MaxLength(50)] IReadOnlyList<RetoJugadoDto> Retos,
    [MaxLength(200)] IReadOnlyList<DominioDto>? Dominio = null);

/// <param name="Reto">Un reto al que ha jugado.</param>
/// <param name="Recientes">Sus respuestas que el dominio todavía no incluye.</param>
public sealed record RetoJugadoDto(TipoReto Reto, [MaxLength(50)] IReadOnlyList<ResultadoDto>? Recientes = null);

/// <summary>Todos los ejercicios de una vez, en el orden en que se juegan.</summary>
public sealed record MisionDto(IReadOnlyList<EjercicioMisionDto> Ejercicios);

/// <param name="Reto">De qué juego viene: de él dependen el color, la estrategia que se dibuja y las cifras.</param>
/// <param name="Apoyo">Cuánto dibujo lo acompaña, según el dominio de su habilidad.</param>
/// <param name="Problema">El problema.</param>
public sealed record EjercicioMisionDto(TipoReto Reto, NivelApoyoVisual Apoyo, ProblemaDto Problema);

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
