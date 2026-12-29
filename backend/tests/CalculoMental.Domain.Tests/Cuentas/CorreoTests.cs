using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Domain.Tests.Cuentas;

public class CorreoTests
{
    [Fact]
    public void Dos_formas_de_escribirlo_son_la_misma_familia()
    {
        var uno = new Correo("  Familia@Ejemplo.COM ");
        var otro = new Correo("familia@ejemplo.com");

        Assert.Equal(otro, uno);
        Assert.Equal(otro.Familia, uno.Familia);
        Assert.Matches("^[0-9a-f]{32}$", uno.Familia);
        Assert.NotEqual(uno.Familia, new Correo("familias@ejemplo.com").Familia);
    }

    [Theory]
    [InlineData("a@b.co")]
    [InlineData("nombre.apellido+juegos@correo.ejemplo.com.mx")]
    [InlineData("o'hara_1@sub-dominio.example")]
    public void Admite_los_correos_normales(string correo) => Assert.Equal(correo, new Correo(correo).Valor);

    [Theory]
    [InlineData("")]
    [InlineData("familia")]
    [InlineData("familia@")]
    [InlineData("familia@ejemplo")]
    [InlineData("@ejemplo.com")]
    [InlineData("dos palabras@ejemplo.com")]
    [InlineData("una@ejemplo.com,otra@ejemplo.com")]
    [InlineData("una@ejemplo.com;otra@ejemplo.com")]
    [InlineData("una@otra@ejemplo.com")]
    [InlineData("\"Nombre\" <una@ejemplo.com>")]
    [InlineData("una@ejemplo.com\nBcc: otra@ejemplo.com")]
    [InlineData("una@ejemplo..com")]
    public void Rechaza_lo_que_no_es_un_solo_correo(string correo) => Assert.Throws<ExcepcionDeDominio>(() => new Correo(correo));

    [Fact]
    public void Rechaza_uno_larguisimo() =>
        Assert.Throws<ExcepcionDeDominio>(() => new Correo($"a@{string.Concat(Enumerable.Repeat("largo.", 50))}com"));
}
