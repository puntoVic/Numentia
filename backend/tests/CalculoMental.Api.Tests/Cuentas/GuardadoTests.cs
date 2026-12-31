using System.Text.Json;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using CalculoMental.Infrastructure.Cuentas;
using Microsoft.Azure.Cosmos;

namespace CalculoMental.Api.Tests.Cuentas;

/// <summary>Lo que debe cumplir cualquier sitio donde se guarden las cuentas: la memoria y Cosmos DB pasan las mismas pruebas.</summary>
public abstract class GuardadoTests
{
    private static readonly DateTimeOffset Ahora = new(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);
    private readonly Correo _correo = new($"{Guid.NewGuid():N}@ejemplo.com");

    protected static CancellationToken Cancelacion => TestContext.Current.CancellationToken;

    protected abstract Task<ICuentasRepositorio> AbrirAsync();

    /// <summary>Es el mismo sitio, visto por la limpieza.</summary>
    private static ICuentasSinUsar Limpieza(ICuentasRepositorio guardado) => (ICuentasSinUsar)guardado;

    [Fact]
    public async Task Quien_llega_tarde_no_pisa_los_codigos_de_otro()
    {
        var guardado = await AbrirAsync();
        Assert.Null(await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion));
        var primero = AccesoPorCorreo.Nuevo.Pedir("p1", "huella", Ahora).Pedir("p2", "otra", Ahora.AddMinutes(1));

        Assert.True(await guardado.GuardarAccesoAsync(_correo.Familia, primero, null, Cancelacion));
        Assert.False(await guardado.GuardarAccesoAsync(_correo.Familia, AccesoPorCorreo.Nuevo, null, Cancelacion));

        var leido = await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion);
        Assert.Equal(primero.Pedidos, leido!.Valor.Pedidos);
        Assert.Equal(primero.Pendientes, leido.Valor.Pendientes);

        Assert.True(await guardado.GuardarAccesoAsync(_correo.Familia, AccesoPorCorreo.Nuevo, leido.Version, Cancelacion));
        Assert.False(await guardado.GuardarAccesoAsync(_correo.Familia, primero, leido.Version, Cancelacion));
        Assert.Empty((await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion))!.Valor.Pendientes);
    }

    [Fact]
    public async Task Cuenta_los_correos_del_dia_sin_pasarse_aunque_lleguen_juntos()
    {
        var guardado = await AbrirAsync();
        var dia = new DateOnly(2027, 1, 1).AddDays(Random.Shared.Next(100_000));

        var contados = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ => guardado.ContarCorreoAsync(dia, 5, Cancelacion)));

        Assert.Equal(5, contados.Count(c => c));
        Assert.True(await guardado.ContarCorreoAsync(dia.AddDays(1), 5, Cancelacion));
    }

    [Fact]
    public async Task El_correo_que_no_sale_se_descuenta_aunque_fallen_varios_a_la_vez()
    {
        var guardado = await AbrirAsync();
        var dia = new DateOnly(2027, 1, 1).AddDays(Random.Shared.Next(100_000));
        await guardado.DescontarCorreoAsync(dia, Cancelacion); // sin nada contado no hace nada
        for (var i = 0; i < 5; i++)
        {
            Assert.True(await guardado.ContarCorreoAsync(dia, 5, Cancelacion));
        }

        await Task.WhenAll(Enumerable.Range(0, 3).Select(_ => guardado.DescontarCorreoAsync(dia, Cancelacion)));

        var contados = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => guardado.ContarCorreoAsync(dia, 5, Cancelacion)));
        Assert.Equal(3, contados.Count(c => c));
    }

    [Fact]
    public async Task Guarda_y_devuelve_la_cuenta_y_sus_sesiones()
    {
        var guardado = await AbrirAsync();
        var cuenta = NuevaCuenta(_correo);
        await guardado.AbrirSesionAsync(cuenta, NuevaSesion("s1"), Cancelacion);
        await guardado.AbrirSesionAsync(cuenta with { VistaEn = Ahora.AddDays(1) }, NuevaSesion("s2"), Cancelacion);

        Assert.Equal(cuenta with { VistaEn = Ahora.AddDays(1) }, await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion));
        Assert.Equal(["s1", "s2"], (await guardado.LeerSesionesAsync(_correo.Familia, Cancelacion)).Select(s => s.Id).Order());
        Assert.Equal(NuevaSesion("s1"), await guardado.LeerSesionAsync(_correo.Familia, "s1", Cancelacion));

        await guardado.CerrarSesionAsync(_correo.Familia, "s1", Cancelacion);
        await guardado.CerrarSesionAsync(_correo.Familia, "s1", Cancelacion); // la segunda vez no molesta
        Assert.Null(await guardado.LeerSesionAsync(_correo.Familia, "s1", Cancelacion));
    }

    [Fact]
    public async Task Renovar_apunta_el_dia_pero_no_resucita_lo_borrado()
    {
        var guardado = await AbrirAsync();
        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);

        await guardado.RenovarAsync(_correo.Familia, "s1", Ahora.AddDays(9), Cancelacion);
        Assert.Equal(Ahora.AddDays(9), (await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion))!.VistaEn);
        Assert.Equal(Ahora.AddDays(9), (await guardado.LeerSesionAsync(_correo.Familia, "s1", Cancelacion))!.VistaEn);

        await guardado.BorrarFamiliaAsync(_correo.Familia, Cancelacion);
        await guardado.RenovarAsync(_correo.Familia, "s1", Ahora.AddDays(20), Cancelacion);
        Assert.Null(await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion));
        Assert.Null(await guardado.LeerSesionAsync(_correo.Familia, "s1", Cancelacion));
    }

    [Fact]
    public async Task Cada_nino_va_por_su_version_y_nadie_se_la_salta()
    {
        var guardado = await AbrirAsync();
        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);
        Assert.Empty(await guardado.LeerNinosAsync(_correo.Familia, Cancelacion));
        Assert.Null(await guardado.LeerNinoAsync(_correo.Familia, "n1", Cancelacion));

        Assert.False(await GuardarAsync("n1", 2, "se salta la primera"));
        Assert.True(await GuardarAsync("n1", 1, "primera"));
        Assert.False(await GuardarAsync("n1", 1, "repetida"));
        Assert.True(await GuardarAsync("n1", 2, "segunda: \"8 + 5\" ñ"));
        Assert.True(await GuardarAsync("n2", 1, "la hermana"));
        Assert.False(await GuardarAsync("n1", 2, "tarde"));

        var leido = await guardado.LeerNinoAsync(_correo.Familia, "n1", Cancelacion);
        Assert.Equal(("n1", 2, Ahora.AddMinutes(2)), (leido!.Id, leido.Version, leido.GuardadoEn));
        Assert.Equal(("nube", "segunda: \"8 + 5\" ñ"), (leido.Progreso!.Dibujo, leido.Progreso.Datos["diario"]));

        Assert.True(await guardado.GuardarNinoAsync(_correo.Familia, new("n1", 3, Ahora, Progreso: null), Cancelacion));
        Assert.Null((await guardado.LeerNinoAsync(_correo.Familia, "n1", Cancelacion))!.Progreso);
        Assert.Equal(
            [new("n1", 3, Ahora, Quitado: true), new ResumenDeNino("n2", 1, Ahora.AddMinutes(1), Quitado: false)],
            (await guardado.LeerNinosAsync(_correo.Familia, Cancelacion)).OrderBy(n => n.Id));

        Task<bool> GuardarAsync(string id, int version, string diario) => guardado.GuardarNinoAsync(
            _correo.Familia, new(id, version, Ahora.AddMinutes(version), new Progreso("nube", new Dictionary<string, string> { ["diario"] = diario })), Cancelacion);
    }

    [Fact]
    public async Task De_varios_que_guardan_a_la_vez_entra_uno_y_de_una_cuenta_borrada_ninguno()
    {
        var guardado = await AbrirAsync();
        var nino = new NinoGuardado("n1", 1, Ahora, new Progreso("nube", new Dictionary<string, string> { ["diario"] = "[]" }));
        Assert.False(await guardado.GuardarNinoAsync(_correo.Familia, nino, Cancelacion)); // sin cuenta

        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);
        foreach (var version in new[] { 1, 2 })
        {
            var entran = await Task.WhenAll(
                Enumerable.Range(0, 8).Select(_ => guardado.GuardarNinoAsync(_correo.Familia, nino with { Version = version }, Cancelacion)));
            Assert.Single(entran, e => e);
        }

        await guardado.BorrarFamiliaAsync(_correo.Familia, Cancelacion);
        Assert.False(await guardado.GuardarNinoAsync(_correo.Familia, nino, Cancelacion));
        Assert.False(await guardado.GuardarNinoAsync(_correo.Familia, nino with { Version = 3 }, Cancelacion));
        Assert.Empty(await guardado.LeerNinosAsync(_correo.Familia, Cancelacion));
    }

    [Fact]
    public async Task Borrar_una_familia_no_deja_nada_suyo_ni_toca_a_las_demas()
    {
        var guardado = await AbrirAsync();
        var vecina = new Correo($"{Guid.NewGuid():N}@ejemplo.com");
        await guardado.AbrirSesionAsync(NuevaCuenta(vecina), NuevaSesion("v1"), Cancelacion);
        await guardado.GuardarAccesoAsync(_correo.Familia, AccesoPorCorreo.Nuevo.Pedir("p", "h", Ahora), null, Cancelacion);
        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);

        await guardado.BorrarFamiliaAsync(_correo.Familia, Cancelacion);
        await guardado.BorrarFamiliaAsync(_correo.Familia, Cancelacion); // la segunda vez no molesta

        Assert.Null(await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion));
        Assert.Null(await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion));
        Assert.Empty(await guardado.LeerSesionesAsync(_correo.Familia, Cancelacion));
        Assert.NotNull(await guardado.LeerCuentaAsync(vecina.Familia, Cancelacion));
        Assert.Single(await guardado.LeerSesionesAsync(vecina.Familia, Cancelacion));
    }

    [Fact]
    public async Task La_limpieza_de_cada_dia_la_hace_uno_solo()
    {
        var limpieza = Limpieza(await AbrirAsync());
        var dia = new DateOnly(2027, 1, 1).AddDays(Random.Shared.Next(100_000));

        var empiezan = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => limpieza.EmpezarLimpiezaAsync(dia, Cancelacion)));

        Assert.Single(empiezan, e => e);
        Assert.True(await limpieza.EmpezarLimpiezaAsync(dia.AddDays(1), Cancelacion));
    }

    [Fact]
    public async Task Encuentra_las_cuentas_sin_usar_de_todas_las_familias_y_solo_esas()
    {
        var guardado = await AbrirAsync();
        var (enUso, soloPidio) = (new Correo($"{Guid.NewGuid():N}@ejemplo.com"), new Correo($"{Guid.NewGuid():N}@ejemplo.com"));
        var vieja = NuevaCuenta(_correo) with { VistaEn = Ahora.AddDays(-400), AvisadaEn = Ahora.AddDays(-35) };
        await guardado.AbrirSesionAsync(vieja, NuevaSesion("s1"), Cancelacion);
        await guardado.AbrirSesionAsync(NuevaCuenta(enUso) with { VistaEn = Ahora.AddDays(-334).AddMilliseconds(1) }, NuevaSesion("s1"), Cancelacion);
        await guardado.GuardarAccesoAsync(soloPidio.Familia, AccesoPorCorreo.Nuevo.Pedir("p", "h", Ahora.AddDays(-400)), null, Cancelacion);

        var encontradas = await Limpieza(guardado).BuscarSinUsarAsync(Ahora.AddDays(-334), Cancelacion);

        Assert.Equal(vieja, Assert.Single(encontradas, e => e.Valor.Correo == _correo).Valor);
        Assert.DoesNotContain(encontradas, e => e.Valor.Correo == enUso || e.Valor.Correo == soloPidio);
    }

    [Fact]
    public async Task Quien_vuelve_a_ultima_hora_no_pierde_nada()
    {
        var guardado = await AbrirAsync();
        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);
        var progreso = new Progreso("nube", new Dictionary<string, string> { ["diario"] = "[]" });
        Assert.True(await guardado.GuardarNinoAsync(_correo.Familia, new("n1", 1, Ahora, progreso), Cancelacion));
        var vista = await MirarAsync();

        await guardado.RenovarAsync(_correo.Familia, "s1", Ahora.AddDays(1), Cancelacion);

        Assert.False(await Limpieza(guardado).GuardarSiNadieHaVueltoAsync(vista.Valor with { AvisadaEn = Ahora }, vista.Version, Cancelacion));
        Assert.False(await Limpieza(guardado).BorrarSiNadieHaVueltoAsync(_correo.Familia, vista.Version, Cancelacion));
        Assert.Equal(NuevaCuenta(_correo) with { VistaEn = Ahora.AddDays(1) }, await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion));
        Assert.NotNull((await guardado.LeerNinoAsync(_correo.Familia, "n1", Cancelacion))!.Progreso);
        Assert.Single(await guardado.LeerSesionesAsync(_correo.Familia, Cancelacion));

        async Task<ConVersion<Cuenta>> MirarAsync() =>
            Assert.Single(await Limpieza(guardado).BuscarSinUsarAsync(Ahora, Cancelacion), c => c.Valor.Correo == _correo);
    }

    [Fact]
    public async Task Si_nadie_vuelve_se_apunta_el_aviso_y_se_borra_todo_lo_suyo()
    {
        var guardado = await AbrirAsync();
        await guardado.AbrirSesionAsync(NuevaCuenta(_correo), NuevaSesion("s1"), Cancelacion);
        await guardado.GuardarAccesoAsync(_correo.Familia, AccesoPorCorreo.Nuevo.Pedir("p", "h", Ahora), null, Cancelacion);
        await guardado.GuardarNinoAsync(_correo.Familia, new("n1", 1, Ahora, new Progreso("nube", new Dictionary<string, string>())), Cancelacion);
        await guardado.GuardarNinoAsync(_correo.Familia, new("n2", 1, Ahora, Progreso: null), Cancelacion);

        var vista = await MirarAsync();
        Assert.True(await Limpieza(guardado).GuardarSiNadieHaVueltoAsync(vista.Valor with { AvisadaEn = Ahora }, vista.Version, Cancelacion));
        Assert.False(await Limpieza(guardado).BorrarSiNadieHaVueltoAsync(_correo.Familia, vista.Version, Cancelacion)); // ya es otra versión

        var avisada = await MirarAsync();
        Assert.Equal(Ahora, avisada.Valor.AvisadaEn);
        Assert.True(await Limpieza(guardado).BorrarSiNadieHaVueltoAsync(_correo.Familia, avisada.Version, Cancelacion));

        Assert.Null(await guardado.LeerCuentaAsync(_correo.Familia, Cancelacion));
        Assert.Null(await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion));
        Assert.Empty(await guardado.LeerSesionesAsync(_correo.Familia, Cancelacion));
        Assert.Empty(await guardado.LeerNinosAsync(_correo.Familia, Cancelacion));

        // Si mientras tanto la borró su dueño, ni la vuelve a crear ni toca lo que haya empezado después.
        Assert.False(await Limpieza(guardado).GuardarSiNadieHaVueltoAsync(avisada.Valor, avisada.Version, Cancelacion));
        await guardado.GuardarAccesoAsync(_correo.Familia, AccesoPorCorreo.Nuevo.Pedir("p", "h", Ahora), null, Cancelacion);
        Assert.False(await Limpieza(guardado).BorrarSiNadieHaVueltoAsync(_correo.Familia, avisada.Version, Cancelacion));
        Assert.NotNull(await guardado.LeerAccesoAsync(_correo.Familia, Cancelacion));

        async Task<ConVersion<Cuenta>> MirarAsync() =>
            Assert.Single(await Limpieza(guardado).BuscarSinUsarAsync(Ahora, Cancelacion), c => c.Valor.Correo == _correo);
    }

    private static Cuenta NuevaCuenta(Correo correo) => new(correo, Ahora, Ahora, new Permiso(1, Ahora));

    private static SesionDeCuenta NuevaSesion(string id) => new(id, $"huella-{id}", TipoDispositivo.IPad, Ahora, Ahora);
}

public sealed class GuardadoEnMemoriaTests : GuardadoTests
{
    private readonly CuentasEnMemoria _guardado = new();

    protected override Task<ICuentasRepositorio> AbrirAsync() => Task.FromResult<ICuentasRepositorio>(_guardado);
}

/// <summary>
/// Contra el emulador de Cosmos DB. Lo arranca la integración continua; en un equipo sin Docker se saltan.
/// Para pasarlas aquí: arrancar el emulador y poner su cadena de conexión en <c>COSMOS_EMULADOR</c>.
/// </summary>
public sealed class GuardadoEnCosmosTests : GuardadoTests, IDisposable
{
    private CosmosClient? _cliente;

    public void Dispose() => _cliente?.Dispose();

    protected override async Task<ICuentasRepositorio> AbrirAsync()
    {
        var cadena = Environment.GetEnvironmentVariable("COSMOS_EMULADOR");
        Assert.SkipWhen(string.IsNullOrEmpty(cadena), "Sin emulador de Cosmos DB.");

        _cliente = new CosmosClient(cadena, new CosmosClientOptions
        {
            ConnectionMode = ConnectionMode.Gateway,
            LimitToEndpoint = true,
            UseSystemTextJsonSerializerWithOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web),
            ServerCertificateCustomValidationCallback = (_, _, _) => true, // el emulador firma su propio certificado
        });

        // Como en infra/main.bicep, salvo los índices: el emulador los admite solo en parte.
        Database baseDeDatos = await _cliente.CreateDatabaseIfNotExistsAsync("numentia-pruebas", cancellationToken: Cancelacion);
        Container cuentas = await baseDeDatos.CreateContainerIfNotExistsAsync(
            new ContainerProperties("cuentas", "/familia") { DefaultTimeToLive = -1 }, cancellationToken: Cancelacion);
        return new CuentasEnCosmos(cuentas);
    }
}
