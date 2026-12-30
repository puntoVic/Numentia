using System.Globalization;
using System.Security.Cryptography;
using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

public abstract record ResultadoPedir
{
    /// <param name="Peticion">Hay que devolverla con el código.</param>
    public sealed record Enviado(string Peticion) : ResultadoPedir;

    public sealed record HayQueEsperar(TimeSpan Espera) : ResultadoPedir;

    /// <summary>Se llegó al tope del día, o el servicio de correo no responde.</summary>
    public sealed record SinCorreo : ResultadoPedir;
}

public abstract record ResultadoEntrar
{
    public sealed record Dentro(string Llave, bool CuentaNueva) : ResultadoEntrar;

    public sealed record Fuera(ResultadoCodigo Motivo, int IntentosQueQuedan) : ResultadoEntrar;
}

/// <summary>Entrar sin contraseña: un código al correo y, con él, una sesión. La primera vez crea la cuenta.</summary>
public sealed class EntrarConCorreo(ICuentasRepositorio repositorio, ICartero cartero, CuentasOpciones opciones, TimeProvider reloj)
{
    /// <summary>
    /// Hace lo mismo tenga cuenta o no, y no lo mira: la respuesta no puede servir para averiguar quién usa Numentia.
    /// </summary>
    public async Task<ResultadoPedir> PedirCodigoAsync(Correo correo, CancellationToken cancelacion)
    {
        ArgumentNullException.ThrowIfNull(correo);

        var codigo = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        var peticion = AlAzar(16);
        while (true)
        {
            var ahora = reloj.GetUtcNow();
            var (acceso, version) = await LeerAsync(correo.Familia, cancelacion);
            if (acceso.EsperaParaPedir(ahora) is { } espera)
            {
                return new ResultadoPedir.HayQueEsperar(espera);
            }

            if (await repositorio.GuardarAccesoAsync(correo.Familia, acceso.Pedir(peticion, Huella(correo, peticion, codigo), ahora), version, cancelacion))
            {
                break;
            }
        }

        var dia = DateOnly.FromDateTime(reloj.GetUtcNow().UtcDateTime);
        if (await repositorio.ContarCorreoAsync(dia, opciones.CorreosPorDia, cancelacion))
        {
            try
            {
                // Si quien lo pide cuelga a medias, sí cuenta: si no, colgar sería la forma de mandar correos sin límite.
                await cartero.EnviarCodigoAsync(correo, codigo, cancelacion);
                return new ResultadoPedir.Enviado(peticion);
            }
            catch (CorreoNoEnviadoException)
            {
                // Quien lo manda ya lo ha apuntado. No gasta el tope: una avería dejaría a todos sin códigos hasta el día siguiente.
                await repositorio.DescontarCorreoAsync(dia, CancellationToken.None);
            }
        }

        // Sin cancelación, como el descuento: aunque ya no espere nadie, lo que no ha salido no puede quedarse contado.
        await RetirarAsync(correo.Familia, peticion, CancellationToken.None);
        return new ResultadoPedir.SinCorreo();
    }

    /// <param name="permiso">El número del texto que ha aceptado.</param>
    public async Task<ResultadoEntrar> EntrarAsync(
        Correo correo, string peticion, string codigo, int permiso, TipoDispositivo dispositivo, CancellationToken cancelacion)
    {
        ArgumentNullException.ThrowIfNull(correo);

        while (true)
        {
            var (acceso, version) = await LeerAsync(correo.Familia, cancelacion);
            var (resultado, despues) = acceso.Comprobar(peticion, Huella(correo, peticion, codigo), reloj.GetUtcNow());

            // Primero se guarda y después se contesta. Si otra petición se ha adelantado, se empieza de nuevo con lo que dejó.
            if (despues != acceso && !await repositorio.GuardarAccesoAsync(correo.Familia, despues, version, cancelacion))
            {
                continue;
            }

            return resultado == ResultadoCodigo.Correcto
                ? await AbrirAsync(correo, permiso, dispositivo, cancelacion)
                : new ResultadoEntrar.Fuera(resultado, despues.IntentosQueQuedan(peticion));
        }
    }

    private async Task<ResultadoEntrar> AbrirAsync(Correo correo, int permiso, TipoDispositivo dispositivo, CancellationToken cancelacion)
    {
        var ahora = reloj.GetUtcNow();
        var habia = await repositorio.LeerCuentaAsync(correo.Familia, cancelacion);
        var cuenta = habia is null
            ? new Cuenta(correo, ahora, ahora, new Permiso(permiso, ahora))
            : habia with { VistaEn = ahora, Permiso = permiso > habia.Permiso.Version ? new Permiso(permiso, ahora) : habia.Permiso };

        var secreto = AlAzar(32);
        var sesion = new SesionDeCuenta(AlAzar(8), Huellas.De(secreto), dispositivo, ahora, ahora);
        var abiertas = await repositorio.LeerSesionesAsync(correo.Familia, cancelacion);
        foreach (var sobra in abiertas.OrderByDescending(s => s.VistaEn).Skip(SesionDeCuenta.MaximoPorCuenta - 1))
        {
            await repositorio.CerrarSesionAsync(correo.Familia, sobra.Id, cancelacion);
        }

        await repositorio.AbrirSesionAsync(cuenta, sesion, cancelacion);
        return new ResultadoEntrar.Dentro(new Llave(correo.Familia, sesion.Id, secreto).ToString(), CuentaNueva: habia is null);
    }

    private async Task RetirarAsync(string familia, string peticion, CancellationToken cancelacion)
    {
        while (true)
        {
            var (acceso, version) = await LeerAsync(familia, cancelacion);
            var despues = acceso.Retirar(peticion);
            if (despues == acceso || await repositorio.GuardarAccesoAsync(familia, despues, version, cancelacion))
            {
                return;
            }
        }
    }

    private async Task<(AccesoPorCorreo Acceso, string? Version)> LeerAsync(string familia, CancellationToken cancelacion) =>
        await repositorio.LeerAccesoAsync(familia, cancelacion) is { } guardado ? (guardado.Valor, guardado.Version) : (AccesoPorCorreo.Nuevo, null);

    private string Huella(Correo correo, string peticion, string codigo) =>
        Huellas.ConClave(opciones.ClaveCodigos, $"{correo.Familia}:{peticion}:{codigo}");

    private static string AlAzar(int bytes) => RandomNumberGenerator.GetHexString(bytes * 2, lowercase: true);
}
