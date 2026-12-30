using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

/// <param name="Version">Para no pisar lo que otra petición haya guardado entre medias.</param>
public sealed record ConVersion<T>(T Valor, string Version);

/// <summary>Todo va separado por familia, y nada de aquí permite buscar entre varias.</summary>
public interface ICuentasRepositorio
{
    Task<ConVersion<AccesoPorCorreo>?> LeerAccesoAsync(string familia, CancellationToken cancelacion);

    /// <param name="version">La que se leyó; nula si no había nada.</param>
    /// <returns><c>false</c> si alguien lo ha cambiado desde entonces: no se guarda, y hay que volver a leer.</returns>
    Task<bool> GuardarAccesoAsync(string familia, AccesoPorCorreo acceso, string? version, CancellationToken cancelacion);

    /// <summary>Cuenta un correo más de ese día, salvo que ya se haya llegado al tope.</summary>
    Task<bool> ContarCorreoAsync(DateOnly dia, int tope, CancellationToken cancelacion);

    /// <summary>Devuelve uno que se contó y no llegó a salir.</summary>
    Task DescontarCorreoAsync(DateOnly dia, CancellationToken cancelacion);

    Task<Cuenta?> LeerCuentaAsync(string familia, CancellationToken cancelacion);

    Task<IReadOnlyList<SesionDeCuenta>> LeerSesionesAsync(string familia, CancellationToken cancelacion);

    Task<SesionDeCuenta?> LeerSesionAsync(string familia, string id, CancellationToken cancelacion);

    /// <summary>Crea la cuenta o la pone al día, y abre la sesión: las dos cosas o ninguna.</summary>
    Task AbrirSesionAsync(Cuenta cuenta, SesionDeCuenta sesion, CancellationToken cancelacion);

    /// <summary>Apunta que se han usado. Si mientras tanto se han borrado, no las vuelve a crear.</summary>
    Task RenovarAsync(string familia, string sesion, DateTimeOffset ahora, CancellationToken cancelacion);

    Task CerrarSesionAsync(string familia, string id, CancellationToken cancelacion);

    /// <summary>También los quitados, mientras dure su marca.</summary>
    Task<IReadOnlyList<ResumenDeNino>> LeerNinosAsync(string familia, CancellationToken cancelacion);

    Task<NinoGuardado?> LeerNinoAsync(string familia, string id, CancellationToken cancelacion);

    /// <summary>Lo guarda solo si lo que hay es justo la versión anterior; la 1, solo si no hay ninguna.</summary>
    /// <returns><c>false</c> si hay otra, o si la cuenta ya no existe: guardar no puede dejar nada de una cuenta borrada.</returns>
    Task<bool> GuardarNinoAsync(string familia, NinoGuardado nino, CancellationToken cancelacion);

    /// <summary>Borra todo lo de una familia: cuenta, sesiones, niños y lo que se añada en su apartado.</summary>
    Task BorrarFamiliaAsync(string familia, CancellationToken cancelacion);
}
