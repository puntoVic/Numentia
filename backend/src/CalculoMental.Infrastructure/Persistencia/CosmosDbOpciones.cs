namespace CalculoMental.Infrastructure.Persistencia;

/// <summary>Sección "CosmosDb" de appsettings.</summary>
public sealed class CosmosDbOpciones
{
    public const string Seccion = "CosmosDb";

    /// <summary>Producción: URL de la cuenta; se autentica con la identidad administrada del contenedor, sin claves.</summary>
    public string? Endpoint { get; init; }

    /// <summary>Desarrollo: cadena del emulador, guardada en user-secrets (nunca en el repositorio).</summary>
    public string? ConnectionString { get; init; }

    public string BaseDeDatos { get; init; } = "numentia";

    public string ContenedorSesiones { get; init; } = "sesiones";

    /// <summary>Partido por <c>/familia</c> y con caducidad activada: los códigos y las sesiones se borran solos.</summary>
    public string ContenedorCuentas { get; init; } = "cuentas";
}
