using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Domain.Tests.Cuentas;

public class AccesoPorCorreoTests
{
    private const string Buena = "huella-buena";
    private const string Mala = "huella-mala";
    private static readonly DateTimeOffset Ahora = new(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);

    [Fact]
    public void El_codigo_vale_una_sola_vez()
    {
        var (resultado, despues) = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora).Comprobar("p1", Buena, Ahora.AddMinutes(9));

        Assert.Equal(ResultadoCodigo.Correcto, resultado);
        Assert.Equal(ResultadoCodigo.Caducado, despues.Comprobar("p1", Buena, Ahora.AddMinutes(9)).Resultado);
    }

    [Fact]
    public void A_los_diez_minutos_ya_no_vale()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora);

        Assert.Equal(ResultadoCodigo.Correcto, acceso.Comprobar("p1", Buena, Ahora.AddMinutes(10).AddTicks(-1)).Resultado);
        Assert.Equal(ResultadoCodigo.Caducado, acceso.Comprobar("p1", Buena, Ahora.AddMinutes(10)).Resultado);
    }

    [Fact]
    public void Con_cinco_fallos_no_entra_ni_el_bueno()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora);
        var resultados = new List<ResultadoCodigo>();
        for (var i = 0; i < AccesoPorCorreo.Intentos; i++)
        {
            (var resultado, acceso) = acceso.Comprobar("p1", Mala, Ahora);
            resultados.Add(resultado);
        }

        Assert.Equal([.. Enumerable.Repeat(ResultadoCodigo.Equivocado, 4), ResultadoCodigo.Agotado], resultados);
        Assert.Equal(ResultadoCodigo.Agotado, acceso.Comprobar("p1", Buena, Ahora).Resultado);
    }

    [Fact]
    public void Pedir_otro_no_anula_el_anterior_y_cada_uno_vale_solo_en_su_dispositivo()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora).Pedir("p2", "huella-dos", Ahora.AddMinutes(1));

        Assert.Equal(ResultadoCodigo.Equivocado, acceso.Comprobar("p1", "huella-dos", Ahora.AddMinutes(2)).Resultado);
        var (primero, despues) = acceso.Comprobar("p1", Buena, Ahora.AddMinutes(2));
        Assert.Equal(ResultadoCodigo.Correcto, primero);
        Assert.Equal(ResultadoCodigo.Correcto, despues.Comprobar("p2", "huella-dos", Ahora.AddMinutes(2)).Resultado);
    }

    [Fact]
    public void Cada_codigo_tiene_sus_intentos_y_fallar_uno_no_gasta_los_del_otro()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora).Pedir("p2", Buena, Ahora);
        for (var i = 0; i < AccesoPorCorreo.Intentos; i++)
        {
            acceso = acceso.Comprobar("p2", Mala, Ahora).Despues;
        }

        Assert.Equal((5, 0, 0), (acceso.IntentosQueQuedan("p1"), acceso.IntentosQueQuedan("p2"), acceso.IntentosQueQuedan("inventada")));
        Assert.Equal(ResultadoCodigo.Agotado, acceso.Comprobar("p2", Buena, Ahora).Resultado);
        Assert.Equal(ResultadoCodigo.Correcto, acceso.Comprobar("p1", Buena, Ahora).Resultado);
    }

    [Fact]
    public void Los_caducados_no_se_acumulan()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora).Pedir("p2", Buena, Ahora.AddMinutes(10));

        Assert.Equal("p2", Assert.Single(acceso.Pendientes).Peticion);
    }

    [Fact]
    public void Quien_no_lo_ha_pedido_no_gasta_los_intentos()
    {
        var acceso = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora);

        var (resultado, despues) = acceso.Comprobar("inventada", Mala, Ahora);

        Assert.Equal(ResultadoCodigo.Caducado, resultado);
        Assert.Same(acceso, despues);
    }

    [Fact]
    public void Solo_tres_por_hora_y_dice_cuanto_falta()
    {
        var acceso = Pedir(AccesoPorCorreo.Nuevo, Ahora, Ahora.AddMinutes(10), Ahora.AddMinutes(20));

        Assert.Equal(TimeSpan.FromMinutes(35), acceso.EsperaParaPedir(Ahora.AddMinutes(25)));
        Assert.Null(acceso.EsperaParaPedir(Ahora.AddMinutes(60)));
        Assert.Throws<InvalidOperationException>(() => acceso.Pedir("p4", Buena, Ahora.AddMinutes(25)));
    }

    [Fact]
    public void Solo_diez_al_dia_aunque_se_espacien()
    {
        var acceso = Pedir(AccesoPorCorreo.Nuevo, [.. Enumerable.Range(0, 10).Select(i => Ahora.AddHours(i))]);

        Assert.Equal(TimeSpan.FromHours(14), acceso.EsperaParaPedir(Ahora.AddHours(10)));
        Assert.Null(acceso.EsperaParaPedir(Ahora.AddHours(24)));
        Assert.Equal(10, acceso.Pedir("p", Buena, Ahora.AddHours(24)).Pedidos.Count);
    }

    [Fact]
    public void El_que_no_llego_a_salir_no_cuenta_ni_vale()
    {
        var antes = AccesoPorCorreo.Nuevo.Pedir("p1", Buena, Ahora);

        // Mientras se intentaba mandar el segundo, alguien ha pedido un tercero.
        var despues = antes.Pedir("p2", Buena, Ahora.AddMinutes(1)).Pedir("p3", Buena, Ahora.AddMinutes(2)).Retirar("p2");

        Assert.Equal([Ahora, Ahora.AddMinutes(2)], despues.Pedidos);
        Assert.Equal(ResultadoCodigo.Correcto, despues.Comprobar("p1", Buena, Ahora.AddMinutes(2)).Resultado);
        Assert.Equal(ResultadoCodigo.Correcto, despues.Comprobar("p3", Buena, Ahora.AddMinutes(2)).Resultado);
        Assert.Equal(ResultadoCodigo.Caducado, despues.Comprobar("p2", Buena, Ahora.AddMinutes(1)).Resultado);
        Assert.Same(despues, despues.Retirar("p2"));
    }

    [Fact]
    public void Quien_entra_puede_entrar_en_otro_dispositivo_sin_esperar()
    {
        var acceso = Pedir(AccesoPorCorreo.Nuevo, Ahora, Ahora).Pedir("p3", Buena, Ahora);
        Assert.NotNull(acceso.EsperaParaPedir(Ahora));

        Assert.Null(acceso.Comprobar("p3", Buena, Ahora).Despues.EsperaParaPedir(Ahora));
    }

    private static AccesoPorCorreo Pedir(AccesoPorCorreo acceso, params DateTimeOffset[] cuando) =>
        cuando.Aggregate(acceso, (a, momento) => a.Pedir("otra", Mala, momento));
}
