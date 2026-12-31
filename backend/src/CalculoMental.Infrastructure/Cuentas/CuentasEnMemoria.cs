using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>Para desarrollar y probar sin base de datos. Se comporta como la de Cosmos DB, y lo comprueban las mismas pruebas.</summary>
public sealed class CuentasEnMemoria : ICuentasRepositorio, ICuentasSinUsar
{
    private sealed class Apartado
    {
        public ConVersion<AccesoPorCorreo>? Acceso { get; set; }

        public ConVersion<Cuenta>? Cuenta { get; set; }

        public Dictionary<string, SesionDeCuenta> Sesiones { get; } = [];

        public Dictionary<string, NinoGuardado> Ninos { get; } = [];
    }

    private readonly Lock _turno = new();
    private readonly Dictionary<string, Apartado> _familias = [];
    private readonly Dictionary<DateOnly, int> _correos = [];
    private readonly HashSet<DateOnly> _limpiezas = [];
    private int _version;

    public Task<ConVersion<AccesoPorCorreo>?> LeerAccesoAsync(string familia, CancellationToken cancelacion) =>
        Task.FromResult(Leer(familia, a => a.Acceso));

    public Task<bool> GuardarAccesoAsync(string familia, AccesoPorCorreo acceso, string? version, CancellationToken cancelacion) =>
        Task.FromResult(Cambiar(familia, a =>
        {
            if (a.Acceso?.Version != version)
            {
                return false;
            }

            a.Acceso = new(acceso, $"{++_version}");
            return true;
        }));

    public Task<bool> ContarCorreoAsync(DateOnly dia, int tope, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            var enviados = _correos.GetValueOrDefault(dia);
            if (enviados >= tope)
            {
                return Task.FromResult(false);
            }

            _correos[dia] = enviados + 1;
            return Task.FromResult(true);
        }
    }

    public Task DescontarCorreoAsync(DateOnly dia, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            if (_correos.GetValueOrDefault(dia) is > 0 and var enviados)
            {
                _correos[dia] = enviados - 1;
            }
        }

        return Task.CompletedTask;
    }

    public Task<Cuenta?> LeerCuentaAsync(string familia, CancellationToken cancelacion) =>
        Task.FromResult(Leer(familia, a => a.Cuenta)?.Valor);

    public Task<IReadOnlyList<SesionDeCuenta>> LeerSesionesAsync(string familia, CancellationToken cancelacion) =>
        Task.FromResult(Leer<IReadOnlyList<SesionDeCuenta>>(familia, a => [.. a.Sesiones.Values]) ?? []);

    public Task<SesionDeCuenta?> LeerSesionAsync(string familia, string id, CancellationToken cancelacion) =>
        Task.FromResult(Leer(familia, a => a.Sesiones.GetValueOrDefault(id)));

    public Task AbrirSesionAsync(Cuenta cuenta, SesionDeCuenta sesion, CancellationToken cancelacion) =>
        Task.FromResult(Cambiar(cuenta.Familia, a =>
        {
            a.Cuenta = new(cuenta, $"{++_version}");
            return a.Sesiones.TryAdd(sesion.Id, sesion);
        }));

    public Task RenovarAsync(string familia, string sesion, DateTimeOffset ahora, CancellationToken cancelacion) =>
        Task.FromResult(Cambiar(familia, a =>
        {
            if (a.Cuenta is null || !a.Sesiones.TryGetValue(sesion, out var suya))
            {
                return false;
            }

            a.Cuenta = new(a.Cuenta.Valor with { VistaEn = ahora }, $"{++_version}");
            a.Sesiones[sesion] = suya with { VistaEn = ahora };
            return true;
        }));

    public Task CerrarSesionAsync(string familia, string id, CancellationToken cancelacion) =>
        Task.FromResult(Cambiar(familia, a => a.Sesiones.Remove(id)));

    public Task<IReadOnlyList<ResumenDeNino>> LeerNinosAsync(string familia, CancellationToken cancelacion) =>
        Task.FromResult(Leer<IReadOnlyList<ResumenDeNino>>(
            familia, a => [.. a.Ninos.Values.Select(n => new ResumenDeNino(n.Id, n.Version, n.GuardadoEn, Quitado: n.Progreso is null))]) ?? []);

    public Task<NinoGuardado?> LeerNinoAsync(string familia, string id, CancellationToken cancelacion) =>
        Task.FromResult(Leer(familia, a => a.Ninos.GetValueOrDefault(id)));

    public Task<bool> GuardarNinoAsync(string familia, NinoGuardado nino, CancellationToken cancelacion) =>
        Task.FromResult(Cambiar(familia, a =>
        {
            if (a.Cuenta is null || (a.Ninos.GetValueOrDefault(nino.Id)?.Version ?? 0) != nino.Version - 1)
            {
                return false;
            }

            a.Ninos[nino.Id] = nino;
            return true;
        }));

    public Task BorrarFamiliaAsync(string familia, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            return Task.FromResult(_familias.Remove(familia));
        }
    }

    public Task<bool> EmpezarLimpiezaAsync(DateOnly dia, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            return Task.FromResult(_limpiezas.Add(dia));
        }
    }

    public Task<IReadOnlyList<ConVersion<Cuenta>>> BuscarSinUsarAsync(DateTimeOffset desde, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            return Task.FromResult<IReadOnlyList<ConVersion<Cuenta>>>(
                [.. _familias.Values.Select(a => a.Cuenta).OfType<ConVersion<Cuenta>>().Where(c => c.Valor.VistaEn <= desde)]);
        }
    }

    public Task<bool> GuardarSiNadieHaVueltoAsync(Cuenta cuenta, string version, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            if (!SigueIgual(cuenta.Familia, version))
            {
                return Task.FromResult(false);
            }

            _familias[cuenta.Familia].Cuenta = new(cuenta, $"{++_version}");
            return Task.FromResult(true);
        }
    }

    public Task<bool> BorrarSiNadieHaVueltoAsync(string familia, string version, CancellationToken cancelacion)
    {
        lock (_turno)
        {
            return Task.FromResult(SigueIgual(familia, version) && _familias.Remove(familia));
        }
    }

    private bool SigueIgual(string familia, string version) =>
        _familias.TryGetValue(familia, out var apartado) && apartado.Cuenta?.Version == version;

    private T? Leer<T>(string familia, Func<Apartado, T?> que) where T : class
    {
        lock (_turno)
        {
            return _familias.TryGetValue(familia, out var apartado) ? que(apartado) : null;
        }
    }

    private bool Cambiar(string familia, Func<Apartado, bool> cambio)
    {
        lock (_turno)
        {
            if (!_familias.TryGetValue(familia, out var apartado))
            {
                _familias[familia] = apartado = new();
            }

            return cambio(apartado);
        }
    }
}
