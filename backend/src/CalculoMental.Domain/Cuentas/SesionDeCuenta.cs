namespace CalculoMental.Domain.Cuentas;

public enum TipoDispositivo
{
    Otro,
    Android,
    IPhone,
    IPad,
    Computadora,
}

/// <summary>Un dispositivo que ha entrado en la cuenta. Dura mientras se use.</summary>
/// <param name="Id">Se puede enseñar: sirve para cerrarla desde otro dispositivo, no para entrar.</param>
/// <param name="Huella">La del secreto que solo tiene el dispositivo.</param>
public sealed record SesionDeCuenta(string Id, string Huella, TipoDispositivo Dispositivo, DateTimeOffset AbiertaEn, DateTimeOffset VistaEn)
{
    public static readonly TimeSpan Duracion = TimeSpan.FromDays(180);

    /// <summary>De sobra para una familia. Al pasarse se cierra la que lleva más sin usarse.</summary>
    public const int MaximoPorCuenta = 20;

    public bool Caducada(DateTimeOffset ahora) => ahora - VistaEn >= Duracion;

    public bool Vale(string secreto, DateTimeOffset ahora) => !Caducada(ahora) && Huellas.Iguales(Huella, Huellas.De(secreto));

    /// <summary>Con una vez al día basta: no hace falta escribir en la base de datos en cada petición.</summary>
    public bool HayQueRenovar(DateTimeOffset ahora) => ahora - VistaEn >= TimeSpan.FromDays(1);
}
