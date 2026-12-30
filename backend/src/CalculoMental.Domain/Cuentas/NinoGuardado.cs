namespace CalculoMental.Domain.Cuentas;

/// <summary>Lo de un niño en la cuenta. La versión sube de uno en uno: es lo que impide que dos dispositivos se pisen.</summary>
/// <param name="Id">Al azar, y lo pone el dispositivo que lo añade: dos sin conexión no pueden elegir el mismo.</param>
/// <param name="Version">La primera es la 1.</param>
/// <param name="Progreso">
/// Nulo si lo han quitado. La marca se queda un tiempo para que los demás dispositivos lo sepan: que falte algo en una lista no
/// basta para borrarle a un niño lo que ha conseguido.
/// </param>
public sealed record NinoGuardado(string Id, int Version, DateTimeOffset GuardadoEn, Progreso? Progreso)
{
    /// <summary>De sobra para una familia, contando los quitados: sin tope, una sola cuenta podría llenar la base de datos.</summary>
    public const int MaximoPorCuenta = 30;

    /// <summary>
    /// Lo que dura la marca de quitado. Lo mismo que una sesión: el dispositivo que tarde más en volver tendrá que entrar otra vez.
    /// </summary>
    public static readonly TimeSpan MemoriaDeQuitado = SesionDeCuenta.Duracion;
}

/// <summary>Para saber si hay algo nuevo sin traerlo entero.</summary>
public sealed record ResumenDeNino(string Id, int Version, DateTimeOffset GuardadoEn, bool Quitado);
