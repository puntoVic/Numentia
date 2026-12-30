using System.ComponentModel.DataAnnotations;
using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Cuentas;

// Contratos HTTP de las cuentas. Están separados del dominio para poder cambiar uno sin romper el otro.

public sealed record SolicitudCodigo([MaxLength(Correo.LongitudMaxima)] string Correo);

/// <param name="Peticion">La app la guarda y la devuelve con el código: solo sirve en el dispositivo que lo pidió.</param>
/// <param name="ValeSegundos">Cuánto dura el código.</param>
public sealed record CodigoEnviado(string Peticion, int ValeSegundos);

/// <param name="Correo">El mismo al que se mandó el código.</param>
/// <param name="Peticion">La que se recibió al pedirlo.</param>
/// <param name="Codigo">Las seis cifras.</param>
/// <param name="Permiso">El número del texto que el adulto ha aceptado. Sin aceptarlo no se puede entrar.</param>
/// <param name="Dispositivo">Para reconocerlo en la lista. Es lo único que se guarda de él.</param>
public sealed record SolicitudEntrar(
    [MaxLength(Correo.LongitudMaxima)] string Correo,
    [RegularExpression("[0-9a-f]{32}")] string Peticion,
    [RegularExpression("[0-9]{6}")] string Codigo,
    [Range(1, Domain.Cuentas.Permiso.UltimaVersion)] int Permiso,
    TipoDispositivo Dispositivo = TipoDispositivo.Otro);

/// <param name="Llave">Se manda en <c>Authorization: Bearer …</c>. Quien la tenga está dentro de la cuenta.</param>
public sealed record SesionAbierta(string Llave, bool CuentaNueva);

public sealed record MiCuentaDto(string Correo, DateTimeOffset CreadaEn, PermisoDto Permiso, IReadOnlyList<DispositivoDto> Dispositivos);

public sealed record PermisoDto(int Version, DateTimeOffset AceptadoEn);

/// <param name="Id">Para cerrar su sesión. No sirve para entrar.</param>
/// <param name="VistoEn">El último día que se usó, sin más detalle que ese.</param>
/// <param name="EsEste">El que hace la pregunta.</param>
public sealed record DispositivoDto(string Id, TipoDispositivo Tipo, DateTimeOffset EntroEn, DateTimeOffset VistoEn, bool EsEste);

/// <summary>Lo mismo que lleva el archivo de copia, y nada más.</summary>
/// <param name="Dibujo">Con cuál juega. No hay nombre.</param>
/// <param name="Datos">Cada cosa que guarda la app, tal cual. El servidor no la lee.</param>
public sealed record ProgresoDto(string Dibujo, IReadOnlyDictionary<string, string> Datos);

public sealed record VersionGuardada(int Version);

public sealed record MisNinosDto(IReadOnlyList<ResumenDeNinoDto> Ninos);

public sealed record ResumenDeNinoDto(string Id, int Version, DateTimeOffset GuardadoEn, bool Quitado);

/// <param name="Progreso">Nulo si lo han quitado.</param>
public sealed record NinoDto(string Id, int Version, DateTimeOffset GuardadoEn, ProgresoDto? Progreso);
