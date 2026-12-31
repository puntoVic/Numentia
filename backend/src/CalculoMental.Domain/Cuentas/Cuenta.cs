namespace CalculoMental.Domain.Cuentas;

/// <summary>La cuenta de una familia. Es del adulto: de los niños no hay aquí ni nombre ni edad.</summary>
/// <param name="VistaEn">Último día que se usó, para borrar las que nadie usa.</param>
/// <param name="Permiso">Qué texto aceptó y cuándo.</param>
/// <param name="AvisadaEn">La última vez que se le avisó de que se iba a borrar. Si después alguien la ha usado, ya no cuenta.</param>
public sealed record Cuenta(Correo Correo, DateTimeOffset CreadaEn, DateTimeOffset VistaEn, Permiso Permiso, DateTimeOffset? AvisadaEn = null)
{
    /// <summary>Lo que se guarda una cuenta que nadie usa: un año. Lo que no se guarda no se puede filtrar.</summary>
    public static readonly TimeSpan SinUsar = TimeSpan.FromDays(365);

    /// <summary>Lo que tiene la familia para volver desde que se le avisa.</summary>
    public static readonly TimeSpan Preaviso = TimeSpan.FromDays(30);

    public string Familia => Correo.Familia;

    private bool Avisada => AvisadaEn > VistaEn;

    public bool HayQueAvisar(DateTimeOffset ahora) => !Avisada && ahora - VistaEn >= SinUsar - Preaviso;

    /// <summary>
    /// El día que se le dice a la familia si se le avisa en este momento. Un aviso que sale tarde da el mismo tiempo para volver.
    /// </summary>
    public DateOnly DiaDeBorrado(DateTimeOffset aviso)
    {
        var (alAno, trasElAviso) = (VistaEn + SinUsar, aviso + Preaviso);
        return Dia(alAno > trasElAviso ? alAno : trasElAviso);
    }

    /// <summary>Nunca sin haber avisado, y con el día que se le dijo ya terminado: aquí empieza horas antes que en México.</summary>
    public bool HayQueBorrar(DateTimeOffset ahora) => Avisada && Dia(ahora) > DiaDeBorrado(AvisadaEn!.Value);

    private static DateOnly Dia(DateTimeOffset momento) => DateOnly.FromDateTime(momento.UtcDateTime);
}

/// <param name="Version">El número del texto que se le enseñó. Sube cuando cambia lo que se guarda o para qué.</param>
public sealed record Permiso(int Version, DateTimeOffset AceptadoEn)
{
    public const int UltimaVersion = 1;
}
