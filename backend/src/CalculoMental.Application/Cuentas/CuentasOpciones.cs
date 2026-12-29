namespace CalculoMental.Application.Cuentas;

/// <summary>Sección «Cuentas» de appsettings.</summary>
public sealed class CuentasOpciones
{
    public const string Seccion = "Cuentas";

    public const int LongitudMinimaDeLaClave = 32;

    /// <summary>Apagadas, sus rutas no existen y no hace falta configurar nada más.</summary>
    public bool Activas { get; init; }

    /// <summary>Protege los códigos si alguien lee la base de datos. Al cambiarla dejan de valer los pendientes, y nada más.</summary>
    public string ClaveCodigos { get; init; } = "";

    /// <summary>Para toda la app. Pone techo al gasto si alguien pide códigos sin parar.</summary>
    public int CorreosPorDia { get; init; } = 200;

    /// <summary>Para cada dirección de Internet: que una sola no se gaste los de todos.</summary>
    public int CodigosPorHoraYDireccion { get; init; } = 20;

    /// <summary>El servicio que manda los correos; se entra con la identidad del contenedor, sin claves.</summary>
    public string EndpointCorreo { get; init; } = "";

    public string Remitente { get; init; } = "";
}
