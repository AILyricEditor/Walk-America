// Built-in example route, generated from OpenStreetMap pedestrian routing.
// Boston, Massachusetts -> High Point, New Jersey
// 266.7 mi, about 87.8 h of walking.
const GEOMETRY_COORDINATES = [
  [-71.058879, 42.360117],
  [-71.062599, 42.361179],
  [-71.070608, 42.360889],
  [-71.099713, 42.363444],
  [-71.104111, 42.365651],
  [-71.130658, 42.363125],
  [-71.133921, 42.363394],
  [-71.145349, 42.361587],
  [-71.183453, 42.365141],
  [-71.18468, 42.365424],
  [-71.190731, 42.3698],
  [-71.193672, 42.370155],
  [-71.20256, 42.373208],
  [-71.209133, 42.373995],
  [-71.213164, 42.375791],
  [-71.222313, 42.377917],
  [-71.238253, 42.376173],
  [-71.269769, 42.37678],
  [-71.269904, 42.375789],
  [-71.270801, 42.375286],
  [-71.276887, 42.375689],
  [-71.284385, 42.372477],
  [-71.288606, 42.371657],
  [-71.305967, 42.372142],
  [-71.313235, 42.37014],
  [-71.361495, 42.364193],
  [-71.38508, 42.361427],
  [-71.410417, 42.359473],
  [-71.414426, 42.359964],
  [-71.418061, 42.361614],
  [-71.426773, 42.359972],
  [-71.441512, 42.36065],
  [-71.449442, 42.360196],
  [-71.454624, 42.360749],
  [-71.458844, 42.35952],
  [-71.466126, 42.355778],
  [-71.475338, 42.355415],
  [-71.491601, 42.350614],
  [-71.502605, 42.350668],
  [-71.505821, 42.349636],
  [-71.508126, 42.34793],
  [-71.510779, 42.347493],
  [-71.514377, 42.347763],
  [-71.518847, 42.349521],
  [-71.525662, 42.349157],
  [-71.530775, 42.352293],
  [-71.534263, 42.351225],
  [-71.542158, 42.351129],
  [-71.552891, 42.348818],
  [-71.570178, 42.341401],
  [-71.580483, 42.341196],
  [-71.59038, 42.338803],
  [-71.594581, 42.336531],
  [-71.606279, 42.334845],
  [-71.614607, 42.329949],
  [-71.626026, 42.32587],
  [-71.636634, 42.320294],
  [-71.640186, 42.319592],
  [-71.643843, 42.31995],
  [-71.648164, 42.319423],
  [-71.650781, 42.317658],
  [-71.652752, 42.313674],
  [-71.65749, 42.307404],
  [-71.65895, 42.306935],
  [-71.667632, 42.305346],
  [-71.67757, 42.305301],
  [-71.681536, 42.303547],
  [-71.687963, 42.298502],
  [-71.693679, 42.296142],
  [-71.702345, 42.295286],
  [-71.708032, 42.296402],
  [-71.715385, 42.296351],
  [-71.725698, 42.287119],
  [-71.732785, 42.28275],
  [-71.734068, 42.280989],
  [-71.734283, 42.279597],
  [-71.736359, 42.279107],
  [-71.739026, 42.27717],
  [-71.739773, 42.277398],
  [-71.742208, 42.275369],
  [-71.769908, 42.27362],
  [-71.791424, 42.262857],
  [-71.795626, 42.26177],
  [-71.802091, 42.263178],
  [-71.804169, 42.26047],
  [-71.806548, 42.258638],
  [-71.829458, 42.246305],
  [-71.841808, 42.242845],
  [-71.856881, 42.239679],
  [-71.865207, 42.241034],
  [-71.868213, 42.24257],
  [-71.871107, 42.242997],
  [-71.873873, 42.242722],
  [-71.883425, 42.239524],
  [-71.885362, 42.239953],
  [-71.893407, 42.245008],
  [-71.897441, 42.245797],
  [-71.903166, 42.244458],
  [-71.906091, 42.244687],
  [-71.908544, 42.246034],
  [-71.910571, 42.246027],
  [-71.91673, 42.244416],
  [-71.919279, 42.244532],
  [-71.923741, 42.243567],
  [-71.936104, 42.24676],
  [-71.939911, 42.24955],
  [-71.947388, 42.2517],
  [-71.954743, 42.255887],
  [-71.959672, 42.256402],
  [-71.96516, 42.255063],
  [-71.972559, 42.252157],
  [-71.976334, 42.251853],
  [-71.992515, 42.244001],
  [-71.998094, 42.243094],
  [-72.000832, 42.241071],
  [-72.002598, 42.238715],
  [-72.013073, 42.233179],
  [-72.019013, 42.231547],
  [-72.031101, 42.23134],
  [-72.042084, 42.227495],
  [-72.048416, 42.226221],
  [-72.053921, 42.226303],
  [-72.075204, 42.217836],
  [-72.081197, 42.212561],
  [-72.084433, 42.211524],
  [-72.090225, 42.210977],
  [-72.092691, 42.211241],
  [-72.096666, 42.214928],
  [-72.098348, 42.21575],
  [-72.102369, 42.216544],
  [-72.106202, 42.215837],
  [-72.110273, 42.216726],
  [-72.114576, 42.218692],
  [-72.121056, 42.218558],
  [-72.125384, 42.219854],
  [-72.128789, 42.223578],
  [-72.131378, 42.229113],
  [-72.135022, 42.235127],
  [-72.136079, 42.235882],
  [-72.141231, 42.235139],
  [-72.144869, 42.233893],
  [-72.152708, 42.233344],
  [-72.160788, 42.234954],
  [-72.164607, 42.232684],
  [-72.171849, 42.22239],
  [-72.177915, 42.219313],
  [-72.181284, 42.216515],
  [-72.187952, 42.213482],
  [-72.194121, 42.213145],
  [-72.203077, 42.21409],
  [-72.20791, 42.2165],
  [-72.210173, 42.216841],
  [-72.216091, 42.215878],
  [-72.221063, 42.216108],
  [-72.225437, 42.213672],
  [-72.235698, 42.211922],
  [-72.240708, 42.212135],
  [-72.248396, 42.209952],
  [-72.256587, 42.209487],
  [-72.26135, 42.205674],
  [-72.263097, 42.202876],
  [-72.26485, 42.201735],
  [-72.265568, 42.200153],
  [-72.267342, 42.198693],
  [-72.267511, 42.193145],
  [-72.268605, 42.191774],
  [-72.274377, 42.190641],
  [-72.282199, 42.191535],
  [-72.285375, 42.190816],
  [-72.28943, 42.190889],
  [-72.292824, 42.189265],
  [-72.296305, 42.188864],
  [-72.302029, 42.186665],
  [-72.307126, 42.185919],
  [-72.311243, 42.183787],
  [-72.314692, 42.183021],
  [-72.315171, 42.18097],
  [-72.318971, 42.179414],
  [-72.319912, 42.176348],
  [-72.321722, 42.174574],
  [-72.340214, 42.164539],
  [-72.350002, 42.161148],
  [-72.354744, 42.160686],
  [-72.360665, 42.158711],
  [-72.365605, 42.155149],
  [-72.368532, 42.154018],
  [-72.381126, 42.152074],
  [-72.409558, 42.153001],
  [-72.41291, 42.152476],
  [-72.419444, 42.154586],
  [-72.423023, 42.153566],
  [-72.42674, 42.151554],
  [-72.433575, 42.151182],
  [-72.438485, 42.148431],
  [-72.455987, 42.149912],
  [-72.461855, 42.151619],
  [-72.478492, 42.148707],
  [-72.491378, 42.142114],
  [-72.521467, 42.136286],
  [-72.52475, 42.134259],
  [-72.52665, 42.131068],
  [-72.531694, 42.126984],
  [-72.542798, 42.122815],
  [-72.549566, 42.116403],
  [-72.566827, 42.11072],
  [-72.57436, 42.109355],
  [-72.581633, 42.105484],
  [-72.587146, 42.100868],
  [-72.589782, 42.101517],
  [-72.58938, 42.101265],
  [-72.590135, 42.100602],
  [-72.589532, 42.099118],
  [-72.590094, 42.098691],
  [-72.584039, 42.093936],
  [-72.582322, 42.090726],
  [-72.579703, 42.082788],
  [-72.58594, 42.081042],
  [-72.589521, 42.075255],
  [-72.599073, 42.064997],
  [-72.608087, 42.053144],
  [-72.616213, 42.045775],
  [-72.617165, 42.025964],
  [-72.616907, 42.019315],
  [-72.613377, 41.989497],
  [-72.614152, 41.973463],
  [-72.616066, 41.96572],
  [-72.62649, 41.959163],
  [-72.627916, 41.957504],
  [-72.627651, 41.951987],
  [-72.629968, 41.935751],
  [-72.62952, 41.934091],
  [-72.62775, 41.932608],
  [-72.627263, 41.925129],
  [-72.625507, 41.919082],
  [-72.625838, 41.915966],
  [-72.627353, 41.912331],
  [-72.625004, 41.908006],
  [-72.625049, 41.90423],
  [-72.627851, 41.888216],
  [-72.624793, 41.878642],
  [-72.627812, 41.873345],
  [-72.629053, 41.867567],
  [-72.630089, 41.865431],
  [-72.635724, 41.859149],
  [-72.643871, 41.852714],
  [-72.644364, 41.849539],
  [-72.646841, 41.846644],
  [-72.648449, 41.841831],
  [-72.653389, 41.837354],
  [-72.654307, 41.832353],
  [-72.655874, 41.829735],
  [-72.657164, 41.813817],
  [-72.658989, 41.808706],
  [-72.658558, 41.805363],
  [-72.662497, 41.798553],
  [-72.663904, 41.794836],
  [-72.668677, 41.792109],
  [-72.672936, 41.777571],
  [-72.672504, 41.772101],
  [-72.672788, 41.771144],
  [-72.674154, 41.77069],
  [-72.673066, 41.769447],
  [-72.673184, 41.766434],
  [-72.676265, 41.755725],
  [-72.679436, 41.752899],
  [-72.683012, 41.751053],
  [-72.683323, 41.747329],
  [-72.69852, 41.738786],
  [-72.701527, 41.734143],
  [-72.706256, 41.733096],
  [-72.708436, 41.729894],
  [-72.710311, 41.724091],
  [-72.713889, 41.71967],
  [-72.716359, 41.718241],
  [-72.716203, 41.714745],
  [-72.723399, 41.699362],
  [-72.724309, 41.69924],
  [-72.72285, 41.695791],
  [-72.721253, 41.687164],
  [-72.722173, 41.681637],
  [-72.721339, 41.67885],
  [-72.720191, 41.678012],
  [-72.717966, 41.6698],
  [-72.737453, 41.633407],
  [-72.74103, 41.625276],
  [-72.743583, 41.616136],
  [-72.751522, 41.604865],
  [-72.760256, 41.588597],
  [-72.769729, 41.574508],
  [-72.774804, 41.56437],
  [-72.776566, 41.558971],
  [-72.782341, 41.548107],
  [-72.789919, 41.536081],
  [-72.799268, 41.526047],
  [-72.817243, 41.492497],
  [-72.82817, 41.479341],
  [-72.836131, 41.461381],
  [-72.840775, 41.454814],
  [-72.850232, 41.437949],
  [-72.851499, 41.43414],
  [-72.855083, 41.430034],
  [-72.862215, 41.416098],
  [-72.875286, 41.39568],
  [-72.880261, 41.385566],
  [-72.902199, 41.349896],
  [-72.907592, 41.341387],
  [-72.911554, 41.342117],
  [-72.912882, 41.341487],
  [-72.911534, 41.33523],
  [-72.9214, 41.314306],
  [-72.925497, 41.308665],
  [-72.927227, 41.307897],
  [-72.9279, 41.308326],
  [-72.932515, 41.302174],
  [-72.947771, 41.297514],
  [-72.954038, 41.296998],
  [-72.957592, 41.295859],
  [-72.960468, 41.292804],
  [-72.969371, 41.289677],
  [-72.977508, 41.285244],
  [-72.987602, 41.278231],
  [-73.044369, 41.232417],
  [-73.051698, 41.22743],
  [-73.056498, 41.226294],
  [-73.057558, 41.224372],
  [-73.056712, 41.222392],
  [-73.057782, 41.221659],
  [-73.065373, 41.217429],
  [-73.068429, 41.216884],
  [-73.077643, 41.213227],
  [-73.086724, 41.207681],
  [-73.107645, 41.199902],
  [-73.112596, 41.200648],
  [-73.11513, 41.199877],
  [-73.122396, 41.195251],
  [-73.124142, 41.18993],
  [-73.127723, 41.186831],
  [-73.139201, 41.186769],
  [-73.142986, 41.185005],
  [-73.15666, 41.183715],
  [-73.17526, 41.17656],
  [-73.17909, 41.177096],
  [-73.187419, 41.179622],
  [-73.192095, 41.178631],
  [-73.198897, 41.174707],
  [-73.209202, 41.173814],
  [-73.22829, 41.156215],
  [-73.235744, 41.154746],
  [-73.243751, 41.149047],
  [-73.25116, 41.146232],
  [-73.25719, 41.141145],
  [-73.263271, 41.141225],
  [-73.276592, 41.139491],
  [-73.283786, 41.139688],
  [-73.291371, 41.138355],
  [-73.327694, 41.138993],
  [-73.340743, 41.137424],
  [-73.347844, 41.139782],
  [-73.358095, 41.141431],
  [-73.364287, 41.140694],
  [-73.367608, 41.137254],
  [-73.371151, 41.136156],
  [-73.375073, 41.131942],
  [-73.379388, 41.129242],
  [-73.402254, 41.123103],
  [-73.405227, 41.121442],
  [-73.40658, 41.121418],
  [-73.408341, 41.11922],
  [-73.410133, 41.119246],
  [-73.410677, 41.118412],
  [-73.413309, 41.117894],
  [-73.41476, 41.116369],
  [-73.416711, 41.111632],
  [-73.418043, 41.11019],
  [-73.419684, 41.109965],
  [-73.420907, 41.107941],
  [-73.440117, 41.100787],
  [-73.450318, 41.094306],
  [-73.458906, 41.088268],
  [-73.474636, 41.072865],
  [-73.482594, 41.062339],
  [-73.487221, 41.060435],
  [-73.498328, 41.058511],
  [-73.507464, 41.060899],
  [-73.511518, 41.05879],
  [-73.519425, 41.056457],
  [-73.527824, 41.055183],
  [-73.530965, 41.055269],
  [-73.533305, 41.052836],
  [-73.537613, 41.051009],
  [-73.546964, 41.050574],
  [-73.553215, 41.048074],
  [-73.562733, 41.048858],
  [-73.566371, 41.048308],
  [-73.570355, 41.046328],
  [-73.576627, 41.041877],
  [-73.584874, 41.040718],
  [-73.590592, 41.042201],
  [-73.602437, 41.036658],
  [-73.618273, 41.036761],
  [-73.621956, 41.035638],
  [-73.626923, 41.03125],
  [-73.628933, 41.033332],
  [-73.637586, 41.030962],
  [-73.640671, 41.030695],
  [-73.643942, 41.033743],
  [-73.650707, 41.03727],
  [-73.656577, 41.037922],
  [-73.658923, 41.039254],
  [-73.663073, 41.037545],
  [-73.667872, 41.039121],
  [-73.675305, 41.036567],
  [-73.680326, 41.042618],
  [-73.682011, 41.045956],
  [-73.69116, 41.039283],
  [-73.71764, 41.036291],
  [-73.720742, 41.034416],
  [-73.746218, 41.031356],
  [-73.755795, 41.032976],
  [-73.760926, 41.032587],
  [-73.762867, 41.034009],
  [-73.767161, 41.032446],
  [-73.775917, 41.031697],
  [-73.779243, 41.036288],
  [-73.78438, 41.039933],
  [-73.794009, 41.041683],
  [-73.797298, 41.043093],
  [-73.801711, 41.043569],
  [-73.817019, 41.053955],
  [-73.839488, 41.063233],
  [-73.844922, 41.063278],
  [-73.851109, 41.064227],
  [-73.862372, 41.06374],
  [-73.862448, 41.065767],
  [-73.864526, 41.065907],
  [-73.86958, 41.069953],
  [-73.874164, 41.071402],
  [-73.911593, 41.071412],
  [-73.915735, 41.072223],
  [-73.91952, 41.074906],
  [-73.921375, 41.079312],
  [-73.920889, 41.081526],
  [-73.921768, 41.083476],
  [-73.921892, 41.089861],
  [-73.927965, 41.091095],
  [-73.927819, 41.092022],
  [-73.928783, 41.092431],
  [-73.937386, 41.094753],
  [-73.940313, 41.094473],
  [-73.944022, 41.092687],
  [-73.952938, 41.094165],
  [-73.959868, 41.094433],
  [-73.973616, 41.091847],
  [-73.986721, 41.090767],
  [-73.992719, 41.090858],
  [-73.996388, 41.091575],
  [-74.009028, 41.096237],
  [-74.025953, 41.101434],
  [-74.039533, 41.108267],
  [-74.047381, 41.109545],
  [-74.071988, 41.107155],
  [-74.078878, 41.109062],
  [-74.084914, 41.108914],
  [-74.089035, 41.110051],
  [-74.119954, 41.112813],
  [-74.136943, 41.112444],
  [-74.144058, 41.115076],
  [-74.149809, 41.114947],
  [-74.154624, 41.116415],
  [-74.159249, 41.120397],
  [-74.161999, 41.127487],
  [-74.166467, 41.130553],
  [-74.167014, 41.133467],
  [-74.16628, 41.136277],
  [-74.167413, 41.138092],
  [-74.170129, 41.139432],
  [-74.183755, 41.141985],
  [-74.188223, 41.14482],
  [-74.1913, 41.148525],
  [-74.199555, 41.14905],
  [-74.201602, 41.150814],
  [-74.204974, 41.155624],
  [-74.207748, 41.157258],
  [-74.212154, 41.157802],
  [-74.217893, 41.155959],
  [-74.219136, 41.153895],
  [-74.220853, 41.153065],
  [-74.233528, 41.151749],
  [-74.237251, 41.150289],
  [-74.255617, 41.163957],
  [-74.255245, 41.168278],
  [-74.258153, 41.174465],
  [-74.256564, 41.17994],
  [-74.257523, 41.186192],
  [-74.255886, 41.19106],
  [-74.256551, 41.194771],
  [-74.258515, 41.195111],
  [-74.260154, 41.197187],
  [-74.265831, 41.200721],
  [-74.266637, 41.202614],
  [-74.266383, 41.204658],
  [-74.264938, 41.206138],
  [-74.263914, 41.209213],
  [-74.263727, 41.211865],
  [-74.265041, 41.213354],
  [-74.264513, 41.214336],
  [-74.264966, 41.216468],
  [-74.264196, 41.217997],
  [-74.265111, 41.219634],
  [-74.263411, 41.220294],
  [-74.263282, 41.222199],
  [-74.260593, 41.224205],
  [-74.26091, 41.225055],
  [-74.259847, 41.229108],
  [-74.260806, 41.230598],
  [-74.265947, 41.229468],
  [-74.266048, 41.232604],
  [-74.269822, 41.239252],
  [-74.27111, 41.244132],
  [-74.274148, 41.25007],
  [-74.279532, 41.247517],
  [-74.284648, 41.243929],
  [-74.290337, 41.244538],
  [-74.295184, 41.241826],
  [-74.297304, 41.241454],
  [-74.302595, 41.245654],
  [-74.313551, 41.251858],
  [-74.321705, 41.252885],
  [-74.32695, 41.251668],
  [-74.330055, 41.252107],
  [-74.334742, 41.249635],
  [-74.342835, 41.247802],
  [-74.34856, 41.250445],
  [-74.352093, 41.250725],
  [-74.353554, 41.253371],
  [-74.354973, 41.253034],
  [-74.357567, 41.253598],
  [-74.358123, 41.254807],
  [-74.360007, 41.25467],
  [-74.360275, 41.256549],
  [-74.3696, 41.256979],
  [-74.382751, 41.255455],
  [-74.384481, 41.257381],
  [-74.395694, 41.259727],
  [-74.400729, 41.261845],
  [-74.402704, 41.263317],
  [-74.409984, 41.263916],
  [-74.422851, 41.268238],
  [-74.428234, 41.2652],
  [-74.432297, 41.264898],
  [-74.440514, 41.265553],
  [-74.443923, 41.267108],
  [-74.44601, 41.26711],
  [-74.451059, 41.268588],
  [-74.453436, 41.270025],
  [-74.455162, 41.269886],
  [-74.456339, 41.270595],
  [-74.45884, 41.270275],
  [-74.461198, 41.271839],
  [-74.462344, 41.274254],
  [-74.466221, 41.275949],
  [-74.473693, 41.275507],
  [-74.480163, 41.27417],
  [-74.485122, 41.275491],
  [-74.488474, 41.278172],
  [-74.489678, 41.281411],
  [-74.489524, 41.283535],
  [-74.492396, 41.286012],
  [-74.49575, 41.286115],
  [-74.497368, 41.287128],
  [-74.506281, 41.284532],
  [-74.513231, 41.28087],
  [-74.522148, 41.282331],
  [-74.532565, 41.285695],
  [-74.536144, 41.289513],
  [-74.541711, 41.292993],
  [-74.544373, 41.293545],
  [-74.551834, 41.292493],
  [-74.55362, 41.293019],
  [-74.556526, 41.294555],
  [-74.559472, 41.298516],
  [-74.560015, 41.300298],
  [-74.561689, 41.301781],
  [-74.568284, 41.303719],
  [-74.571555, 41.3018],
  [-74.57609, 41.302307],
  [-74.578206, 41.301462],
  [-74.583066, 41.304591],
  [-74.589743, 41.30696],
  [-74.594542, 41.307819],
  [-74.603782, 41.311905],
  [-74.610521, 41.313319],
  [-74.612996, 41.313133],
  [-74.617676, 41.31491],
  [-74.616495, 41.321477],
  [-74.618385, 41.322048],
  [-74.621175, 41.319619],
  [-74.623047, 41.319675],
  [-74.62343, 41.320512],
  [-74.63033, 41.323688],
  [-74.635566, 41.327659],
  [-74.638989, 41.327544],
  [-74.641767, 41.329049],
  [-74.643863, 41.328803],
  [-74.646407, 41.326954],
  [-74.64749, 41.3275],
  [-74.648976, 41.326388],
  [-74.653006, 41.320027],
  [-74.655145, 41.318057],
  [-74.660191, 41.316071],
  [-74.663519, 41.318554],
  [-74.663441, 41.319403],
  [-74.661313, 41.319704],
  [-74.660546, 41.321993],
  [-74.661568, 41.320845],
];

export const DEFAULT_SAVED_ROUTE = {
  "id": "default-massachusetts-new-jersey",
  "name": "Massachusetts to New Jersey",
  "startingLocation": {
    "id": "default-boston",
    "name": "Boston, Massachusetts",
    "description": "Massachusetts State House",
    "latitude": 42.3601,
    "longitude": -71.0589
  },
  "destinationLocation": {
    "id": "default-high-point",
    "name": "High Point, New Jersey",
    "description": "Top of New Jersey",
    "latitude": 41.3206,
    "longitude": -74.6615
  },
  "waypoints": [
    {
      "id": "default-worcester",
      "name": "Worcester, Massachusetts",
      "description": "Central Massachusetts",
      "latitude": 42.2626,
      "longitude": -71.8023
    },
    {
      "id": "default-springfield",
      "name": "Springfield, Massachusetts",
      "description": "Western Massachusetts",
      "latitude": 42.1015,
      "longitude": -72.5898
    },
    {
      "id": "default-hartford",
      "name": "Hartford, Connecticut",
      "description": "Connecticut River Valley",
      "latitude": 41.7658,
      "longitude": -72.6734
    },
    {
      "id": "default-new-haven",
      "name": "New Haven, Connecticut",
      "description": "Long Island Sound",
      "latitude": 41.3083,
      "longitude": -72.9279
    },
    {
      "id": "default-white-plains",
      "name": "White Plains, New York",
      "description": "Hudson Valley",
      "latitude": 41.034,
      "longitude": -73.7629
    }
  ],
  "route": {
    "geometry": {
      "type": "Feature",
      "properties": {
        "costing": "pedestrian"
      },
      "geometry": {
        "type": "LineString",
        "coordinates": GEOMETRY_COORDINATES
      }
    },
    "bounds": [
      [
        -74.663519,
        41.030695
      ],
      [
        -71.058879,
        42.377917
      ]
    ],
    "stops": [
      {
        "latitude": 42.3601,
        "longitude": -71.0589
      },
      {
        "latitude": 42.2626,
        "longitude": -71.8023
      },
      {
        "latitude": 42.1015,
        "longitude": -72.5898
      },
      {
        "latitude": 41.7658,
        "longitude": -72.6734
      },
      {
        "latitude": 41.3083,
        "longitude": -72.9279
      },
      {
        "latitude": 41.034,
        "longitude": -73.7629
      },
      {
        "latitude": 41.3206,
        "longitude": -74.6615
      }
    ],
    "distanceMiles": 266.7409,
    "durationSeconds": 316074.96,
    "directions": [
      {
        "id": "0-0-0",
        "type": 1,
        "instruction": "Walk south on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0018,
        "durationSeconds": 2.117
      },
      {
        "id": "0-0-1",
        "type": 14,
        "instruction": "Make a sharp left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "0-0-2",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0602,
        "durationSeconds": 71.858
      },
      {
        "id": "0-0-3",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0105,
        "durationSeconds": 12
      },
      {
        "id": "0-0-4",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.064,
        "durationSeconds": 72.705
      },
      {
        "id": "0-0-5",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0136,
        "durationSeconds": 20.529
      },
      {
        "id": "0-0-6",
        "type": 10,
        "instruction": "Turn right onto Cambridge Street.",
        "travelType": "foot",
        "streetNames": [
          "Cambridge Street"
        ],
        "distanceMiles": 0.4716,
        "durationSeconds": 531.084
      },
      {
        "id": "0-0-7",
        "type": 9,
        "instruction": "Bear right to stay on Cambridge Street.",
        "travelType": "foot",
        "streetNames": [
          "Cambridge Street"
        ],
        "distanceMiles": 0.704,
        "durationSeconds": 795.468
      },
      {
        "id": "0-0-8",
        "type": 15,
        "instruction": "Turn left onto Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.8289,
        "durationSeconds": 943.646
      },
      {
        "id": "0-0-9",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.251,
        "durationSeconds": 288.176
      },
      {
        "id": "0-0-10",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0074,
        "durationSeconds": 8.47
      },
      {
        "id": "0-0-11",
        "type": 10,
        "instruction": "Turn right onto Massachusetts Avenue/MA 2A.",
        "travelType": "foot",
        "streetNames": [
          "Massachusetts Avenue",
          "MA 2A"
        ],
        "distanceMiles": 0.0161,
        "durationSeconds": 19.353
      },
      {
        "id": "0-0-12",
        "type": 15,
        "instruction": "Turn left onto Western Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Western Avenue"
        ],
        "distanceMiles": 0.1161,
        "durationSeconds": 134
      },
      {
        "id": "0-0-13",
        "type": 22,
        "instruction": "Keep straight to stay on Western Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Western Avenue"
        ],
        "distanceMiles": 1.211,
        "durationSeconds": 1377.687
      },
      {
        "id": "0-0-14",
        "type": 22,
        "instruction": "Keep straight to stay on Western Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Western Avenue"
        ],
        "distanceMiles": 0.8084,
        "durationSeconds": 922.893
      },
      {
        "id": "0-0-15",
        "type": 23,
        "instruction": "Keep right to stay on Western Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Western Avenue"
        ],
        "distanceMiles": 0.6586,
        "durationSeconds": 773.277
      },
      {
        "id": "0-0-16",
        "type": 23,
        "instruction": "Keep right to take Arsenal Street.",
        "travelType": "foot",
        "streetNames": [
          "Arsenal Street"
        ],
        "distanceMiles": 0.128,
        "durationSeconds": 148.729
      },
      {
        "id": "0-0-17",
        "type": 23,
        "instruction": "Keep right to stay on Arsenal Street.",
        "travelType": "foot",
        "streetNames": [
          "Arsenal Street"
        ],
        "distanceMiles": 1.2321,
        "durationSeconds": 1395.351
      },
      {
        "id": "0-0-18",
        "type": 9,
        "instruction": "Bear right onto Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 1.5298,
        "durationSeconds": 1788.874
      },
      {
        "id": "0-0-19",
        "type": 8,
        "instruction": "Continue.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "0-0-20",
        "type": 24,
        "instruction": "Keep left to take Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 0.5927,
        "durationSeconds": 663.416
      },
      {
        "id": "0-0-21",
        "type": 23,
        "instruction": "Keep right to stay on Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 0.8065,
        "durationSeconds": 939.258
      },
      {
        "id": "0-0-22",
        "type": 23,
        "instruction": "Keep right to stay on Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 0.2758,
        "durationSeconds": 315.329
      },
      {
        "id": "0-0-23",
        "type": 24,
        "instruction": "Keep left to stay on Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 0.3374,
        "durationSeconds": 381.543
      },
      {
        "id": "0-0-24",
        "type": 23,
        "instruction": "Keep right to stay on Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 0.0441,
        "durationSeconds": 50.118
      },
      {
        "id": "0-0-25",
        "type": 23,
        "instruction": "Keep right to take Main Street/MA 117.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "MA 117"
        ],
        "distanceMiles": 1.0345,
        "durationSeconds": 1262.407
      },
      {
        "id": "0-0-26",
        "type": 15,
        "instruction": "Turn left onto Jones Road.",
        "travelType": "foot",
        "streetNames": [
          "Jones Road"
        ],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "0-0-27",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "0-0-28",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.205,
        "durationSeconds": 229.999
      },
      {
        "id": "0-0-29",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.2441,
        "durationSeconds": 277.412
      },
      {
        "id": "0-0-30",
        "type": 16,
        "instruction": "Bear left onto Mass Central Rail Trail -- Wayside.",
        "travelType": "foot",
        "streetNames": [
          "Mass Central Rail Trail -- Wayside"
        ],
        "distanceMiles": 4.4508,
        "durationSeconds": 5225.884
      },
      {
        "id": "0-0-31",
        "type": 15,
        "instruction": "Turn left to stay on Mass Central Rail Trail -- Wayside.",
        "travelType": "foot",
        "streetNames": [
          "Mass Central Rail Trail -- Wayside"
        ],
        "distanceMiles": 0.0068,
        "durationSeconds": 7.765
      },
      {
        "id": "0-0-32",
        "type": 10,
        "instruction": "Turn right to stay on Mass Central Rail Trail -- Wayside.",
        "travelType": "foot",
        "streetNames": [
          "Mass Central Rail Trail -- Wayside"
        ],
        "distanceMiles": 0.4859,
        "durationSeconds": 563.517
      },
      {
        "id": "0-0-33",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0018,
        "durationSeconds": 2.117
      },
      {
        "id": "0-0-34",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0111,
        "durationSeconds": 17.707
      },
      {
        "id": "0-0-35",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0173,
        "durationSeconds": 20.763
      },
      {
        "id": "0-0-36",
        "type": 8,
        "instruction": "Continue on Mass Central Rail Trail -- Wayside (proposed).",
        "travelType": "foot",
        "streetNames": [
          "Mass Central Rail Trail -- Wayside (proposed)"
        ],
        "distanceMiles": 1.4291,
        "durationSeconds": 1623.529
      },
      {
        "id": "0-0-37",
        "type": 8,
        "instruction": "Continue on Mass Central Rail Trail -- Wayside.",
        "travelType": "foot",
        "streetNames": [
          "Mass Central Rail Trail -- Wayside"
        ],
        "distanceMiles": 1.0526,
        "durationSeconds": 1196.763
      },
      {
        "id": "0-0-38",
        "type": 15,
        "instruction": "Turn left onto Boston Post Road/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road",
          "US 20"
        ],
        "distanceMiles": 1.7342,
        "durationSeconds": 2032.248
      },
      {
        "id": "0-0-39",
        "type": 24,
        "instruction": "Keep left to stay on Boston Post Road/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road",
          "US 20"
        ],
        "distanceMiles": 0.653,
        "durationSeconds": 762.632
      },
      {
        "id": "0-0-40",
        "type": 24,
        "instruction": "Keep left to stay on Boston Post Road East/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road East",
          "US 20"
        ],
        "distanceMiles": 3.7083,
        "durationSeconds": 4444.025
      },
      {
        "id": "0-0-41",
        "type": 24,
        "instruction": "Keep left to stay on US 20.",
        "travelType": "foot",
        "streetNames": [
          "US 20"
        ],
        "distanceMiles": 0.1634,
        "durationSeconds": 186.646
      },
      {
        "id": "0-0-42",
        "type": 24,
        "instruction": "Keep left to take East Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "East Main Street",
          "US 20"
        ],
        "distanceMiles": 0.4268,
        "durationSeconds": 549.517
      },
      {
        "id": "0-0-43",
        "type": 22,
        "instruction": "Keep straight to take Lincoln Street.",
        "travelType": "foot",
        "streetNames": [
          "Lincoln Street"
        ],
        "distanceMiles": 1.5323,
        "durationSeconds": 1898.142
      },
      {
        "id": "0-0-44",
        "type": 10,
        "instruction": "Turn right onto Lakeside Avenue/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Lakeside Avenue",
          "US 20"
        ],
        "distanceMiles": 0.2249,
        "durationSeconds": 251.125
      },
      {
        "id": "0-0-45",
        "type": 23,
        "instruction": "Keep right to stay on Lakeside Avenue/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Lakeside Avenue",
          "US 20"
        ],
        "distanceMiles": 0.338,
        "durationSeconds": 413.859
      },
      {
        "id": "0-0-46",
        "type": 24,
        "instruction": "Keep left to stay on US 20.",
        "travelType": "foot",
        "streetNames": [
          "US 20"
        ],
        "distanceMiles": 0.1522,
        "durationSeconds": 162.382
      },
      {
        "id": "0-0-47",
        "type": 24,
        "instruction": "Keep left to take Boston Post Road West/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road West",
          "US 20"
        ],
        "distanceMiles": 0.8978,
        "durationSeconds": 945.507
      },
      {
        "id": "0-0-48",
        "type": 24,
        "instruction": "Keep left to stay on US 20.",
        "travelType": "foot",
        "streetNames": [
          "US 20"
        ],
        "distanceMiles": 1.1538,
        "durationSeconds": 1381.062
      },
      {
        "id": "0-0-49",
        "type": 24,
        "instruction": "Keep left to take Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "US 20"
        ],
        "distanceMiles": 2.6998,
        "durationSeconds": 3122.066
      },
      {
        "id": "0-0-50",
        "type": 23,
        "instruction": "Keep right to stay on West Main Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "West Main Street",
          "US 20"
        ],
        "distanceMiles": 0.0534,
        "durationSeconds": 60.71
      },
      {
        "id": "0-0-51",
        "type": 23,
        "instruction": "Keep right to stay on West Main Street.",
        "travelType": "foot",
        "streetNames": [
          "West Main Street"
        ],
        "distanceMiles": 1.636,
        "durationSeconds": 1962.746
      },
      {
        "id": "0-0-52",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 1.5963,
        "durationSeconds": 2038.535
      },
      {
        "id": "0-0-53",
        "type": 24,
        "instruction": "Keep left to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.0391,
        "durationSeconds": 41.871
      },
      {
        "id": "0-0-54",
        "type": 16,
        "instruction": "Bear left onto Maple Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Maple Avenue"
        ],
        "distanceMiles": 1.1395,
        "durationSeconds": 1249.031
      },
      {
        "id": "0-0-55",
        "type": 24,
        "instruction": "Keep left to stay on Maple Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Maple Avenue"
        ],
        "distanceMiles": 0.3659,
        "durationSeconds": 384.035
      },
      {
        "id": "0-0-56",
        "type": 10,
        "instruction": "Turn right onto Beach Road.",
        "travelType": "foot",
        "streetNames": [
          "Beach Road"
        ],
        "distanceMiles": 0.351,
        "durationSeconds": 401.832
      },
      {
        "id": "0-0-57",
        "type": 15,
        "instruction": "Turn left onto Elm Street.",
        "travelType": "foot",
        "streetNames": [
          "Elm Street"
        ],
        "distanceMiles": 0.1534,
        "durationSeconds": 165.742
      },
      {
        "id": "0-0-58",
        "type": 23,
        "instruction": "Keep right to stay on Elm Street.",
        "travelType": "foot",
        "streetNames": [
          "Elm Street"
        ],
        "distanceMiles": 0.036,
        "durationSeconds": 40.218
      },
      {
        "id": "0-0-59",
        "type": 9,
        "instruction": "Bear right onto MA 9/Boston Turnpike. Continue on MA 9.",
        "travelType": "foot",
        "streetNames": [
          "MA 9"
        ],
        "distanceMiles": 1.4198,
        "durationSeconds": 1709.636
      },
      {
        "id": "0-0-60",
        "type": 8,
        "instruction": "Continue.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0099,
        "durationSeconds": 12.421
      },
      {
        "id": "0-0-61",
        "type": 24,
        "instruction": "Keep left to take Shrewsbury Street.",
        "travelType": "foot",
        "streetNames": [
          "Shrewsbury Street"
        ],
        "distanceMiles": 1.1215,
        "durationSeconds": 1237.656
      },
      {
        "id": "0-0-62",
        "type": 24,
        "instruction": "Keep left to stay on Shrewsbury Street.",
        "travelType": "foot",
        "streetNames": [
          "Shrewsbury Street"
        ],
        "distanceMiles": 0.3349,
        "durationSeconds": 373.23
      },
      {
        "id": "0-0-63",
        "type": 23,
        "instruction": "Keep right to stay on Shrewsbury Street.",
        "travelType": "foot",
        "streetNames": [
          "Shrewsbury Street"
        ],
        "distanceMiles": 0.0192,
        "durationSeconds": 21.882
      },
      {
        "id": "0-0-64",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0043,
        "durationSeconds": 4.941
      },
      {
        "id": "0-0-65",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0223,
        "durationSeconds": 25.41
      },
      {
        "id": "0-0-66",
        "type": 24,
        "instruction": "Keep left to take the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0447,
        "durationSeconds": 54.507
      },
      {
        "id": "0-0-67",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.648
      },
      {
        "id": "0-0-68",
        "type": 10,
        "instruction": "Turn right onto Front Street.",
        "travelType": "foot",
        "streetNames": [
          "Front Street"
        ],
        "distanceMiles": 0.2541,
        "durationSeconds": 293.296
      },
      {
        "id": "0-0-69",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0043,
        "durationSeconds": 4.941
      },
      {
        "id": "0-0-70",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1298,
        "durationSeconds": 151.421
      },
      {
        "id": "0-0-71",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0416,
        "durationSeconds": 47.292
      },
      {
        "id": "0-0-72",
        "type": 4,
        "instruction": "You have arrived at your destination.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      },
      {
        "id": "1-0-0",
        "type": 1,
        "instruction": "Walk south on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0198,
        "durationSeconds": 22.588
      },
      {
        "id": "1-0-1",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0093,
        "durationSeconds": 10.588
      },
      {
        "id": "1-0-2",
        "type": 15,
        "instruction": "Turn left onto Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 1.8752,
        "durationSeconds": 2139.437
      },
      {
        "id": "1-0-3",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.0341,
        "durationSeconds": 38.823
      },
      {
        "id": "1-0-4",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.0944,
        "durationSeconds": 106.035
      },
      {
        "id": "1-0-5",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.1702,
        "durationSeconds": 207.105
      },
      {
        "id": "1-0-6",
        "type": 23,
        "instruction": "Keep right at the fork.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0118,
        "durationSeconds": 14.411
      },
      {
        "id": "1-0-7",
        "type": 22,
        "instruction": "Keep straight to take MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 0.3032,
        "durationSeconds": 358.388
      },
      {
        "id": "1-0-8",
        "type": 23,
        "instruction": "Keep right to stay on MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 0.4641,
        "durationSeconds": 589.007
      },
      {
        "id": "1-0-9",
        "type": 24,
        "instruction": "Keep left to stay on MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 0.5182,
        "durationSeconds": 651.106
      },
      {
        "id": "1-0-10",
        "type": 22,
        "instruction": "Keep straight to stay on MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 0.2379,
        "durationSeconds": 295.058
      },
      {
        "id": "1-0-11",
        "type": 15,
        "instruction": "Turn left onto Mccarthy Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Mccarthy Avenue"
        ],
        "distanceMiles": 0.0043,
        "durationSeconds": 4.941
      },
      {
        "id": "1-0-12",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.8096,
        "durationSeconds": 1000.855
      },
      {
        "id": "1-0-13",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0031,
        "durationSeconds": 3.529
      },
      {
        "id": "1-0-14",
        "type": 15,
        "instruction": "Turn left onto MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 1.0836,
        "durationSeconds": 1370.498
      },
      {
        "id": "1-0-15",
        "type": 24,
        "instruction": "Keep left to stay on MA 9.",
        "travelType": "foot",
        "streetNames": [
          "MA 9"
        ],
        "distanceMiles": 5.5556,
        "durationSeconds": 6645.578
      },
      {
        "id": "1-0-16",
        "type": 24,
        "instruction": "Keep left to take MA 9/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "Main Street"
        ],
        "distanceMiles": 1.4459,
        "durationSeconds": 1617.146
      },
      {
        "id": "1-0-17",
        "type": 23,
        "instruction": "Keep right to stay on MA 9/West Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "West Main Street"
        ],
        "distanceMiles": 2.1368,
        "durationSeconds": 2507.029
      },
      {
        "id": "1-0-18",
        "type": 24,
        "instruction": "Keep left to stay on MA 9.",
        "travelType": "foot",
        "streetNames": [
          "MA 9"
        ],
        "distanceMiles": 2.0132,
        "durationSeconds": 2307.925
      },
      {
        "id": "1-0-19",
        "type": 23,
        "instruction": "Keep right to take MA 9/South Maple Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "South Maple Street"
        ],
        "distanceMiles": 0.1335,
        "durationSeconds": 199.093
      },
      {
        "id": "1-0-20",
        "type": 23,
        "instruction": "Keep right to stay on MA 9/South Maple Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "South Maple Street"
        ],
        "distanceMiles": 0.351,
        "durationSeconds": 457.269
      },
      {
        "id": "1-0-21",
        "type": 24,
        "instruction": "Keep left to stay on MA 9.",
        "travelType": "foot",
        "streetNames": [
          "MA 9"
        ],
        "distanceMiles": 2.8396,
        "durationSeconds": 3265.257
      },
      {
        "id": "1-0-22",
        "type": 24,
        "instruction": "Keep left to take MA 9/East Main Street.",
        "travelType": "foot",
        "streetNames": [
          "MA 9",
          "East Main Street"
        ],
        "distanceMiles": 1.2309,
        "durationSeconds": 1417.212
      },
      {
        "id": "1-0-23",
        "type": 15,
        "instruction": "Turn left onto Boston Post Road/MA 19/MA 67. Continue on MA 67.",
        "travelType": "foot",
        "streetNames": [
          "MA 67"
        ],
        "distanceMiles": 5.0933,
        "durationSeconds": 5844.509
      },
      {
        "id": "1-0-24",
        "type": 23,
        "instruction": "Keep right to stay on MA 67.",
        "travelType": "foot",
        "streetNames": [
          "MA 67"
        ],
        "distanceMiles": 1.3757,
        "durationSeconds": 1604.724
      },
      {
        "id": "1-0-25",
        "type": 10,
        "instruction": "Turn right onto Old Warren Road.",
        "travelType": "foot",
        "streetNames": [
          "Old Warren Road"
        ],
        "distanceMiles": 3.4063,
        "durationSeconds": 4430.199
      },
      {
        "id": "1-0-26",
        "type": 15,
        "instruction": "Turn left onto Ware Street/MA 32.",
        "travelType": "foot",
        "streetNames": [
          "Ware Street",
          "MA 32"
        ],
        "distanceMiles": 0.3666,
        "durationSeconds": 432.847
      },
      {
        "id": "1-0-27",
        "type": 24,
        "instruction": "Keep left to stay on MA 32.",
        "travelType": "foot",
        "streetNames": [
          "MA 32"
        ],
        "distanceMiles": 0.635,
        "durationSeconds": 685.367
      },
      {
        "id": "1-0-28",
        "type": 10,
        "instruction": "Turn right onto Shearer Street.",
        "travelType": "foot",
        "streetNames": [
          "Shearer Street"
        ],
        "distanceMiles": 1.1253,
        "durationSeconds": 1294.253
      },
      {
        "id": "1-0-29",
        "type": 16,
        "instruction": "Bear left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0323,
        "durationSeconds": 35.3
      },
      {
        "id": "1-0-30",
        "type": 9,
        "instruction": "Bear right onto Wilbraham Street/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Wilbraham Street",
          "US 20"
        ],
        "distanceMiles": 0.8761,
        "durationSeconds": 1081.953
      },
      {
        "id": "1-0-31",
        "type": 23,
        "instruction": "Keep right to stay on Wilbraham Street.",
        "travelType": "foot",
        "streetNames": [
          "Wilbraham Street"
        ],
        "distanceMiles": 0.658,
        "durationSeconds": 774.945
      },
      {
        "id": "1-0-32",
        "type": 24,
        "instruction": "Keep left to take US 20.",
        "travelType": "foot",
        "streetNames": [
          "US 20"
        ],
        "distanceMiles": 2.9515,
        "durationSeconds": 3425.054
      },
      {
        "id": "1-0-33",
        "type": 23,
        "instruction": "Keep right to take Boston Road/US 20.",
        "travelType": "foot",
        "streetNames": [
          "Boston Road",
          "US 20"
        ],
        "distanceMiles": 0.2584,
        "durationSeconds": 285.457
      },
      {
        "id": "1-0-34",
        "type": 23,
        "instruction": "Keep right to stay on Boston Road.",
        "travelType": "foot",
        "streetNames": [
          "Boston Road"
        ],
        "distanceMiles": 4.129,
        "durationSeconds": 4734.89
      },
      {
        "id": "1-0-35",
        "type": 23,
        "instruction": "Keep right to stay on Boston Road.",
        "travelType": "foot",
        "streetNames": [
          "Boston Road"
        ],
        "distanceMiles": 2.0455,
        "durationSeconds": 2333.902
      },
      {
        "id": "1-0-36",
        "type": 24,
        "instruction": "Keep left to stay on Boston Road.",
        "travelType": "foot",
        "streetNames": [
          "Boston Road"
        ],
        "distanceMiles": 1.6677,
        "durationSeconds": 1889.066
      },
      {
        "id": "1-0-37",
        "type": 23,
        "instruction": "Keep right to take State Street.",
        "travelType": "foot",
        "streetNames": [
          "State Street"
        ],
        "distanceMiles": 0.7698,
        "durationSeconds": 876.992
      },
      {
        "id": "1-0-38",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0043,
        "durationSeconds": 4.941
      },
      {
        "id": "1-0-39",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0987,
        "durationSeconds": 112.234
      },
      {
        "id": "1-0-40",
        "type": 23,
        "instruction": "Keep right to take the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.228,
        "durationSeconds": 229.972
      },
      {
        "id": "1-0-41",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0037,
        "durationSeconds": 4.234
      },
      {
        "id": "1-0-42",
        "type": 10,
        "instruction": "Turn right onto State Street.",
        "travelType": "foot",
        "streetNames": [
          "State Street"
        ],
        "distanceMiles": 0.3864,
        "durationSeconds": 410.925
      },
      {
        "id": "1-0-43",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0683,
        "durationSeconds": 77.644
      },
      {
        "id": "1-0-44",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0229,
        "durationSeconds": 26.117
      },
      {
        "id": "1-0-45",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0024,
        "durationSeconds": 2.824
      },
      {
        "id": "1-0-46",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0037,
        "durationSeconds": 4.234
      },
      {
        "id": "1-0-47",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0142,
        "durationSeconds": 16.234
      },
      {
        "id": "1-0-48",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0223,
        "durationSeconds": 23.378
      },
      {
        "id": "1-0-49",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0378,
        "durationSeconds": 48.402
      },
      {
        "id": "1-0-50",
        "type": 4,
        "instruction": "You have arrived at your destination.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      },
      {
        "id": "2-0-0",
        "type": 1,
        "instruction": "Walk southeast on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0272,
        "durationSeconds": 31.01
      },
      {
        "id": "2-0-1",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0602,
        "durationSeconds": 68.47
      },
      {
        "id": "2-0-2",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0093,
        "durationSeconds": 13.588
      },
      {
        "id": "2-0-3",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1037,
        "durationSeconds": 117.882
      },
      {
        "id": "2-0-4",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0478,
        "durationSeconds": 59.352
      },
      {
        "id": "2-0-5",
        "type": 15,
        "instruction": "Turn left onto Hall of Fame Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Hall of Fame Avenue"
        ],
        "distanceMiles": 0.927,
        "durationSeconds": 1057.176
      },
      {
        "id": "2-0-6",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0031,
        "durationSeconds": 3.529
      },
      {
        "id": "2-0-7",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.6853,
        "durationSeconds": 796.388
      },
      {
        "id": "2-0-8",
        "type": 40,
        "instruction": "Take the stairs.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0186,
        "durationSeconds": 19.482
      },
      {
        "id": "2-0-9",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.4113,
        "durationSeconds": 470.293
      },
      {
        "id": "2-0-10",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.646
      },
      {
        "id": "2-0-11",
        "type": 10,
        "instruction": "Turn right onto River Road.",
        "travelType": "foot",
        "streetNames": [
          "River Road"
        ],
        "distanceMiles": 2.4829,
        "durationSeconds": 2818.475
      },
      {
        "id": "2-0-12",
        "type": 24,
        "instruction": "Keep left to stay on River Road.",
        "travelType": "foot",
        "streetNames": [
          "River Road"
        ],
        "distanceMiles": 0.0242,
        "durationSeconds": 30.282
      },
      {
        "id": "2-0-13",
        "type": 15,
        "instruction": "Turn left onto Main Street/MA 159.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "MA 159"
        ],
        "distanceMiles": 1.764,
        "durationSeconds": 2078.845
      },
      {
        "id": "2-0-14",
        "type": 24,
        "instruction": "Keep left to take East Street North/CT 159.",
        "travelType": "foot",
        "streetNames": [
          "East Street North",
          "CT 159"
        ],
        "distanceMiles": 4.2936,
        "durationSeconds": 4934.065
      },
      {
        "id": "2-0-15",
        "type": 24,
        "instruction": "Keep left to stay on CT 159.",
        "travelType": "foot",
        "streetNames": [
          "CT 159"
        ],
        "distanceMiles": 3.1515,
        "durationSeconds": 3580.724
      },
      {
        "id": "2-0-16",
        "type": 24,
        "instruction": "Keep left to take South Main Street/CT 159.",
        "travelType": "foot",
        "streetNames": [
          "South Main Street",
          "CT 159"
        ],
        "distanceMiles": 0.3982,
        "durationSeconds": 442.081
      },
      {
        "id": "2-0-17",
        "type": 15,
        "instruction": "Turn left onto South Main Street/CT 159. Continue on CT 159.",
        "travelType": "foot",
        "streetNames": [
          "CT 159"
        ],
        "distanceMiles": 4.6577,
        "durationSeconds": 5390.529
      },
      {
        "id": "2-0-18",
        "type": 24,
        "instruction": "Keep left to stay on CT 159.",
        "travelType": "foot",
        "streetNames": [
          "CT 159"
        ],
        "distanceMiles": 1.6317,
        "durationSeconds": 1894.185
      },
      {
        "id": "2-0-19",
        "type": 23,
        "instruction": "Keep right to take Windsor Avenue/CT 159.",
        "travelType": "foot",
        "streetNames": [
          "Windsor Avenue",
          "CT 159"
        ],
        "distanceMiles": 0.0484,
        "durationSeconds": 50.652
      },
      {
        "id": "2-0-20",
        "type": 23,
        "instruction": "Keep right to stay on Windsor Avenue/CT 159.",
        "travelType": "foot",
        "streetNames": [
          "Windsor Avenue",
          "CT 159"
        ],
        "distanceMiles": 0.7729,
        "durationSeconds": 854.32
      },
      {
        "id": "2-0-21",
        "type": 23,
        "instruction": "Keep right to stay on Windsor Avenue/CT 159.",
        "travelType": "foot",
        "streetNames": [
          "Windsor Avenue",
          "CT 159"
        ],
        "distanceMiles": 1.9349,
        "durationSeconds": 2185.402
      },
      {
        "id": "2-0-22",
        "type": 15,
        "instruction": "Turn left onto Windsor Street.",
        "travelType": "foot",
        "streetNames": [
          "Windsor Street"
        ],
        "distanceMiles": 0.9898,
        "durationSeconds": 1137.515
      },
      {
        "id": "2-0-23",
        "type": 24,
        "instruction": "Keep left to stay on Windsor Street.",
        "travelType": "foot",
        "streetNames": [
          "Windsor Street"
        ],
        "distanceMiles": 0.2678,
        "durationSeconds": 305.238
      },
      {
        "id": "2-0-24",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "2-0-25",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1485,
        "durationSeconds": 168.705
      },
      {
        "id": "2-0-26",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0111,
        "durationSeconds": 15.707
      },
      {
        "id": "2-0-27",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0068,
        "durationSeconds": 7.765
      },
      {
        "id": "2-0-28",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0497,
        "durationSeconds": 60.917
      },
      {
        "id": "2-0-29",
        "type": 24,
        "instruction": "Keep left to take the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0205,
        "durationSeconds": 23.294
      },
      {
        "id": "2-0-30",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0776,
        "durationSeconds": 117.451
      },
      {
        "id": "2-0-31",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0161,
        "durationSeconds": 21.351
      },
      {
        "id": "2-0-32",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0024,
        "durationSeconds": 2.822
      },
      {
        "id": "2-0-33",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.008,
        "durationSeconds": 9.175
      },
      {
        "id": "2-0-34",
        "type": 15,
        "instruction": "Turn left onto US 44/Main Street.",
        "travelType": "foot",
        "streetNames": [
          "US 44",
          "Main Street"
        ],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.646
      },
      {
        "id": "2-0-35",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.3349,
        "durationSeconds": 372.492
      },
      {
        "id": "2-0-36",
        "type": 4,
        "instruction": "You have arrived at your destination.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      },
      {
        "id": "3-0-0",
        "type": 1,
        "instruction": "Walk south on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.5822,
        "durationSeconds": 663.727
      },
      {
        "id": "3-0-1",
        "type": 23,
        "instruction": "Keep right to stay on Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.21,
        "durationSeconds": 240.588
      },
      {
        "id": "3-0-2",
        "type": 9,
        "instruction": "Bear right onto Retreat Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Retreat Avenue"
        ],
        "distanceMiles": 0.2845,
        "durationSeconds": 347.658
      },
      {
        "id": "3-0-3",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "3-0-4",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.2081,
        "durationSeconds": 250.953
      },
      {
        "id": "3-0-5",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "3-0-6",
        "type": 15,
        "instruction": "Turn left onto Washington Street.",
        "travelType": "foot",
        "streetNames": [
          "Washington Street"
        ],
        "distanceMiles": 0.1727,
        "durationSeconds": 194.541
      },
      {
        "id": "3-0-7",
        "type": 10,
        "instruction": "Turn right onto New Britain Avenue.",
        "travelType": "foot",
        "streetNames": [
          "New Britain Avenue"
        ],
        "distanceMiles": 1.5907,
        "durationSeconds": 1824.75
      },
      {
        "id": "3-0-8",
        "type": 16,
        "instruction": "Bear left onto Newington Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Newington Avenue"
        ],
        "distanceMiles": 1.1936,
        "durationSeconds": 1344
      },
      {
        "id": "3-0-9",
        "type": 15,
        "instruction": "Turn left onto Mountain Road.",
        "travelType": "foot",
        "streetNames": [
          "Mountain Road"
        ],
        "distanceMiles": 0.1895,
        "durationSeconds": 222.917
      },
      {
        "id": "3-0-10",
        "type": 23,
        "instruction": "Keep right to take Connecticut Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Connecticut Avenue"
        ],
        "distanceMiles": 1.0426,
        "durationSeconds": 1206.373
      },
      {
        "id": "3-0-11",
        "type": 15,
        "instruction": "Turn left onto Hall Street.",
        "travelType": "foot",
        "streetNames": [
          "Hall Street"
        ],
        "distanceMiles": 0.0093,
        "durationSeconds": 10.588
      },
      {
        "id": "3-0-12",
        "type": 10,
        "instruction": "Turn right onto Olive Street.",
        "travelType": "foot",
        "streetNames": [
          "Olive Street"
        ],
        "distanceMiles": 0.1435,
        "durationSeconds": 179.364
      },
      {
        "id": "3-0-13",
        "type": 10,
        "instruction": "Turn right onto Ellsworth Street.",
        "travelType": "foot",
        "streetNames": [
          "Ellsworth Street"
        ],
        "distanceMiles": 0.0211,
        "durationSeconds": 24
      },
      {
        "id": "3-0-14",
        "type": 24,
        "instruction": "Keep left to stay on Ellsworth Street.",
        "travelType": "foot",
        "streetNames": [
          "Ellsworth Street"
        ],
        "distanceMiles": 0.0285,
        "durationSeconds": 31.849
      },
      {
        "id": "3-0-15",
        "type": 15,
        "instruction": "Turn left onto Main Street/CT 176.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "CT 176"
        ],
        "distanceMiles": 0.8916,
        "durationSeconds": 1051.659
      },
      {
        "id": "3-0-16",
        "type": 24,
        "instruction": "Keep left at the fork.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0223,
        "durationSeconds": 27.953
      },
      {
        "id": "3-0-17",
        "type": 24,
        "instruction": "Keep left at the fork.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0379,
        "durationSeconds": 48.364
      },
      {
        "id": "3-0-18",
        "type": 16,
        "instruction": "Bear left onto Main Street/CT 176.",
        "travelType": "foot",
        "streetNames": [
          "Main Street",
          "CT 176"
        ],
        "distanceMiles": 1.1563,
        "durationSeconds": 1346.935
      },
      {
        "id": "3-0-19",
        "type": 23,
        "instruction": "Keep right to take US 5.",
        "travelType": "foot",
        "streetNames": [
          "US 5"
        ],
        "distanceMiles": 8.7948,
        "durationSeconds": 10280.411
      },
      {
        "id": "3-0-20",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.646
      },
      {
        "id": "3-0-21",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.2665,
        "durationSeconds": 281.238
      },
      {
        "id": "3-0-22",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "3-0-23",
        "type": 10,
        "instruction": "Turn right onto North Broad Street/US 5.",
        "travelType": "foot",
        "streetNames": [
          "North Broad Street",
          "US 5"
        ],
        "distanceMiles": 1.4086,
        "durationSeconds": 1694.527
      },
      {
        "id": "3-0-24",
        "type": 23,
        "instruction": "Keep right to stay on Broad Street/US 5.",
        "travelType": "foot",
        "streetNames": [
          "Broad Street",
          "US 5"
        ],
        "distanceMiles": 1.2533,
        "durationSeconds": 1411.589
      },
      {
        "id": "3-0-25",
        "type": 24,
        "instruction": "Keep left to stay on South Broad Street/US 5.",
        "travelType": "foot",
        "streetNames": [
          "South Broad Street",
          "US 5"
        ],
        "distanceMiles": 0.7245,
        "durationSeconds": 824.185
      },
      {
        "id": "3-0-26",
        "type": 23,
        "instruction": "Keep right to take CT 150.",
        "travelType": "foot",
        "streetNames": [
          "CT 150"
        ],
        "distanceMiles": 3.0117,
        "durationSeconds": 3443.927
      },
      {
        "id": "3-0-27",
        "type": 10,
        "instruction": "Turn right onto Masonic Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Masonic Avenue"
        ],
        "distanceMiles": 0.1454,
        "durationSeconds": 179.8
      },
      {
        "id": "3-0-28",
        "type": 9,
        "instruction": "Bear right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0254,
        "durationSeconds": 33.458
      },
      {
        "id": "3-0-29",
        "type": 16,
        "instruction": "Bear left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0764,
        "durationSeconds": 91.412
      },
      {
        "id": "3-0-30",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0155,
        "durationSeconds": 15.529
      },
      {
        "id": "3-0-31",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.036,
        "durationSeconds": 38.908
      },
      {
        "id": "3-0-32",
        "type": 10,
        "instruction": "Turn right onto Masonic Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Masonic Avenue"
        ],
        "distanceMiles": 0.2665,
        "durationSeconds": 287.578
      },
      {
        "id": "3-0-33",
        "type": 10,
        "instruction": "Turn right onto South Turnpike Road.",
        "travelType": "foot",
        "streetNames": [
          "South Turnpike Road"
        ],
        "distanceMiles": 1.7932,
        "durationSeconds": 2079.339
      },
      {
        "id": "3-0-34",
        "type": 23,
        "instruction": "Keep right to take Hartford Turnpike.",
        "travelType": "foot",
        "streetNames": [
          "Hartford Turnpike"
        ],
        "distanceMiles": 0.2858,
        "durationSeconds": 344.554
      },
      {
        "id": "3-0-35",
        "type": 24,
        "instruction": "Keep left to stay on Hartford Turnpike.",
        "travelType": "foot",
        "streetNames": [
          "Hartford Turnpike"
        ],
        "distanceMiles": 6.7661,
        "durationSeconds": 7906.074
      },
      {
        "id": "3-0-36",
        "type": 10,
        "instruction": "Turn right onto Davis Street.",
        "travelType": "foot",
        "streetNames": [
          "Davis Street"
        ],
        "distanceMiles": 0.2945,
        "durationSeconds": 341.082
      },
      {
        "id": "3-0-37",
        "type": 16,
        "instruction": "Bear left onto Whitney Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Whitney Avenue"
        ],
        "distanceMiles": 1.9796,
        "durationSeconds": 2242.074
      },
      {
        "id": "3-0-38",
        "type": 23,
        "instruction": "Keep right to take Temple Street.",
        "travelType": "foot",
        "streetNames": [
          "Temple Street"
        ],
        "distanceMiles": 0.443,
        "durationSeconds": 500.523
      },
      {
        "id": "3-0-39",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.648
      },
      {
        "id": "3-0-40",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0155,
        "durationSeconds": 17.648
      },
      {
        "id": "3-0-41",
        "type": 23,
        "instruction": "Keep right to take the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0888,
        "durationSeconds": 104.117
      },
      {
        "id": "3-0-42",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0391,
        "durationSeconds": 53.363
      },
      {
        "id": "3-0-43",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0105,
        "durationSeconds": 12
      },
      {
        "id": "3-0-44",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.351
      },
      {
        "id": "3-0-45",
        "type": 4,
        "instruction": "You have arrived at your destination.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      },
      {
        "id": "4-0-0",
        "type": 1,
        "instruction": "Walk southwest on College Street.",
        "travelType": "foot",
        "streetNames": [
          "College Street"
        ],
        "distanceMiles": 0.4902,
        "durationSeconds": 552.042
      },
      {
        "id": "4-0-1",
        "type": 9,
        "instruction": "Bear right onto Congress Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Congress Avenue"
        ],
        "distanceMiles": 0.8021,
        "durationSeconds": 899.432
      },
      {
        "id": "4-0-2",
        "type": 24,
        "instruction": "Keep left to stay on Congress Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Congress Avenue"
        ],
        "distanceMiles": 0.0329,
        "durationSeconds": 34.418
      },
      {
        "id": "4-0-3",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "4-0-4",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0161,
        "durationSeconds": 18.353
      },
      {
        "id": "4-0-5",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0074,
        "durationSeconds": 8.47
      },
      {
        "id": "4-0-6",
        "type": 10,
        "instruction": "Turn right onto Columbus Avenue/US 1. Continue on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 0.6263,
        "durationSeconds": 727.819
      },
      {
        "id": "4-0-7",
        "type": 23,
        "instruction": "Keep right to take Boston Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road",
          "US 1"
        ],
        "distanceMiles": 5.3742,
        "durationSeconds": 6220.255
      },
      {
        "id": "4-0-8",
        "type": 22,
        "instruction": "Keep straight to stay on Boston Post Road.",
        "travelType": "foot",
        "streetNames": [
          "Boston Post Road"
        ],
        "distanceMiles": 1.938,
        "durationSeconds": 2224.702
      },
      {
        "id": "4-0-9",
        "type": 9,
        "instruction": "Bear right onto South Broad Street/CT 162.",
        "travelType": "foot",
        "streetNames": [
          "South Broad Street",
          "CT 162"
        ],
        "distanceMiles": 0.4859,
        "durationSeconds": 555.147
      },
      {
        "id": "4-0-10",
        "type": 23,
        "instruction": "Keep right to stay on CT 162.",
        "travelType": "foot",
        "streetNames": [
          "CT 162"
        ],
        "distanceMiles": 0.7412,
        "durationSeconds": 871.623
      },
      {
        "id": "4-0-11",
        "type": 24,
        "instruction": "Keep left to take Bridgeport Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Bridgeport Avenue"
        ],
        "distanceMiles": 2.1884,
        "durationSeconds": 2479.47
      },
      {
        "id": "4-0-12",
        "type": 16,
        "instruction": "Bear left onto Ferry Boulevard/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Ferry Boulevard",
          "US 1"
        ],
        "distanceMiles": 0.2441,
        "durationSeconds": 271.087
      },
      {
        "id": "4-0-13",
        "type": 24,
        "instruction": "Keep left to take Ferry Boulevard/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Ferry Boulevard",
          "CT 130"
        ],
        "distanceMiles": 0.2162,
        "durationSeconds": 245.717
      },
      {
        "id": "4-0-14",
        "type": 24,
        "instruction": "Keep left to stay on Ferry Boulevard/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Ferry Boulevard",
          "CT 130"
        ],
        "distanceMiles": 0.5878,
        "durationSeconds": 671.689
      },
      {
        "id": "4-0-15",
        "type": 23,
        "instruction": "Keep right to stay on CT 130.",
        "travelType": "foot",
        "streetNames": [
          "CT 130"
        ],
        "distanceMiles": 1.6441,
        "durationSeconds": 1872.782
      },
      {
        "id": "4-0-16",
        "type": 23,
        "instruction": "Keep right to stay on CT 130.",
        "travelType": "foot",
        "streetNames": [
          "CT 130"
        ],
        "distanceMiles": 1.1569,
        "durationSeconds": 1329.658
      },
      {
        "id": "4-0-17",
        "type": 23,
        "instruction": "Keep right to take Stratford Avenue/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Stratford Avenue",
          "CT 130"
        ],
        "distanceMiles": 0.425,
        "durationSeconds": 484.679
      },
      {
        "id": "4-0-18",
        "type": 24,
        "instruction": "Keep left to stay on CT 130.",
        "travelType": "foot",
        "streetNames": [
          "CT 130"
        ],
        "distanceMiles": 0.6965,
        "durationSeconds": 803.888
      },
      {
        "id": "4-0-19",
        "type": 23,
        "instruction": "Keep right to take Fairfield Avenue/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Fairfield Avenue",
          "CT 130"
        ],
        "distanceMiles": 1.4564,
        "durationSeconds": 1665.033
      },
      {
        "id": "4-0-20",
        "type": 24,
        "instruction": "Keep left to stay on Fairfield Avenue/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Fairfield Avenue",
          "CT 130"
        ],
        "distanceMiles": 0.2721,
        "durationSeconds": 322.279
      },
      {
        "id": "4-0-21",
        "type": 23,
        "instruction": "Keep right to stay on CT 130.",
        "travelType": "foot",
        "streetNames": [
          "CT 130"
        ],
        "distanceMiles": 1.4658,
        "durationSeconds": 1683.99
      },
      {
        "id": "4-0-22",
        "type": 24,
        "instruction": "Keep left to take Post Road/CT 130.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "CT 130"
        ],
        "distanceMiles": 0.2081,
        "durationSeconds": 230.765
      },
      {
        "id": "4-0-23",
        "type": 23,
        "instruction": "Keep right to stay on Post Road.",
        "travelType": "foot",
        "streetNames": [
          "Post Road"
        ],
        "distanceMiles": 2.0219,
        "durationSeconds": 2328.212
      },
      {
        "id": "4-0-24",
        "type": 24,
        "instruction": "Keep left to take Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "US 1"
        ],
        "distanceMiles": 0.4306,
        "durationSeconds": 531.578
      },
      {
        "id": "4-0-25",
        "type": 24,
        "instruction": "Keep left to stay on Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "US 1"
        ],
        "distanceMiles": 0.0236,
        "durationSeconds": 24.677
      },
      {
        "id": "4-0-26",
        "type": 23,
        "instruction": "Keep right to stay on Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "US 1"
        ],
        "distanceMiles": 0.1224,
        "durationSeconds": 136.63
      },
      {
        "id": "4-0-27",
        "type": 23,
        "instruction": "Keep right to stay on Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "US 1"
        ],
        "distanceMiles": 0.2454,
        "durationSeconds": 283.421
      },
      {
        "id": "4-0-28",
        "type": 23,
        "instruction": "Keep right to stay on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 6.2944,
        "durationSeconds": 7285.595
      },
      {
        "id": "4-0-29",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "4-0-30",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1422,
        "durationSeconds": 143.98
      },
      {
        "id": "4-0-31",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.013,
        "durationSeconds": 19.824
      },
      {
        "id": "4-0-32",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0037,
        "durationSeconds": 4.234
      },
      {
        "id": "4-0-33",
        "type": 24,
        "instruction": "Keep left to take the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0869,
        "durationSeconds": 100.691
      },
      {
        "id": "4-0-34",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0093,
        "durationSeconds": 15.589
      },
      {
        "id": "4-0-35",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0142,
        "durationSeconds": 17.238
      },
      {
        "id": "4-0-36",
        "type": 8,
        "instruction": "Continue.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0149,
        "durationSeconds": 16.941
      },
      {
        "id": "4-0-37",
        "type": 8,
        "instruction": "Continue on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0422,
        "durationSeconds": 48
      },
      {
        "id": "4-0-38",
        "type": 15,
        "instruction": "Turn left onto Park Street.",
        "travelType": "foot",
        "streetNames": [
          "Park Street"
        ],
        "distanceMiles": 0.0074,
        "durationSeconds": 8.468
      },
      {
        "id": "4-0-39",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0981,
        "durationSeconds": 106.429
      },
      {
        "id": "4-0-40",
        "type": 8,
        "instruction": "Continue on Lewis Lane.",
        "travelType": "foot",
        "streetNames": [
          "Lewis Lane"
        ],
        "distanceMiles": 0.0553,
        "durationSeconds": 55.285
      },
      {
        "id": "4-0-41",
        "type": 16,
        "instruction": "Bear left onto Brook Street.",
        "travelType": "foot",
        "streetNames": [
          "Brook Street"
        ],
        "distanceMiles": 0.0049,
        "durationSeconds": 6.648
      },
      {
        "id": "4-0-42",
        "type": 10,
        "instruction": "Turn right onto Wall Street.",
        "travelType": "foot",
        "streetNames": [
          "Wall Street"
        ],
        "distanceMiles": 0.256,
        "durationSeconds": 300.707
      },
      {
        "id": "4-0-43",
        "type": 24,
        "instruction": "Keep left to stay on Wall Street.",
        "travelType": "foot",
        "streetNames": [
          "Wall Street"
        ],
        "distanceMiles": 0.4492,
        "durationSeconds": 517.921
      },
      {
        "id": "4-0-44",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0074,
        "durationSeconds": 8.468
      },
      {
        "id": "4-0-45",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0484,
        "durationSeconds": 55.054
      },
      {
        "id": "4-0-46",
        "type": 23,
        "instruction": "Keep right to take the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.082,
        "durationSeconds": 109.128
      },
      {
        "id": "4-0-47",
        "type": 15,
        "instruction": "Turn left onto Van Buren Avenue/US 1. Continue on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 1.2365,
        "durationSeconds": 1493.605
      },
      {
        "id": "4-0-48",
        "type": 24,
        "instruction": "Keep left to stay on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 1.1973,
        "durationSeconds": 1347.015
      },
      {
        "id": "4-0-49",
        "type": 23,
        "instruction": "Keep right to take Post Road/US 1.",
        "travelType": "foot",
        "streetNames": [
          "Post Road",
          "US 1"
        ],
        "distanceMiles": 1.1023,
        "durationSeconds": 1254.91
      },
      {
        "id": "4-0-50",
        "type": 22,
        "instruction": "Keep straight to stay on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 2.9583,
        "durationSeconds": 3455.64
      },
      {
        "id": "4-0-51",
        "type": 9,
        "instruction": "Bear right toward CT 106 North/Glenbrook.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0236,
        "durationSeconds": 35.675
      },
      {
        "id": "4-0-52",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.5387,
        "durationSeconds": 611.601
      },
      {
        "id": "4-0-53",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0068,
        "durationSeconds": 7.765
      },
      {
        "id": "4-0-54",
        "type": 10,
        "instruction": "Turn right onto East Main Street/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Main Street",
          "US 1"
        ],
        "distanceMiles": 0.3287,
        "durationSeconds": 391.046
      },
      {
        "id": "4-0-55",
        "type": 23,
        "instruction": "Keep right to stay on East Main Street/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Main Street",
          "US 1"
        ],
        "distanceMiles": 0.0932,
        "durationSeconds": 104.257
      },
      {
        "id": "4-0-56",
        "type": 16,
        "instruction": "Bear left to stay on East Main Street/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Main Street",
          "US 1"
        ],
        "distanceMiles": 0.0161,
        "durationSeconds": 16.882
      },
      {
        "id": "4-0-57",
        "type": 22,
        "instruction": "Keep straight to stay on US 1.",
        "travelType": "foot",
        "streetNames": [
          "US 1"
        ],
        "distanceMiles": 2.514,
        "durationSeconds": 2939.082
      },
      {
        "id": "4-0-58",
        "type": 24,
        "instruction": "Keep left to take East Putnam Avenue/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Putnam Avenue",
          "US 1"
        ],
        "distanceMiles": 0.1975,
        "durationSeconds": 257.648
      },
      {
        "id": "4-0-59",
        "type": 23,
        "instruction": "Keep right to stay on East Putnam Avenue/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Putnam Avenue",
          "US 1"
        ],
        "distanceMiles": 1.5236,
        "durationSeconds": 1775.589
      },
      {
        "id": "4-0-60",
        "type": 24,
        "instruction": "Keep left to stay on East Putnam Avenue/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Putnam Avenue",
          "US 1"
        ],
        "distanceMiles": 0.3255,
        "durationSeconds": 384.792
      },
      {
        "id": "4-0-61",
        "type": 23,
        "instruction": "Keep right to stay on East Putnam Avenue/US 1.",
        "travelType": "foot",
        "streetNames": [
          "East Putnam Avenue",
          "US 1"
        ],
        "distanceMiles": 1.0799,
        "durationSeconds": 1393.644
      },
      {
        "id": "4-0-62",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0074,
        "durationSeconds": 8.468
      },
      {
        "id": "4-0-63",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0006,
        "durationSeconds": 0.707
      },
      {
        "id": "4-0-64",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1652,
        "durationSeconds": 196.23
      },
      {
        "id": "4-0-65",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0012,
        "durationSeconds": 1.41
      },
      {
        "id": "4-0-66",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.644
      },
      {
        "id": "4-0-67",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0062,
        "durationSeconds": 6.492
      },
      {
        "id": "4-0-68",
        "type": 24,
        "instruction": "Keep left to take Lake Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Lake Avenue"
        ],
        "distanceMiles": 0.1677,
        "durationSeconds": 180.66
      },
      {
        "id": "4-0-69",
        "type": 23,
        "instruction": "Keep right to stay on Lake Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Lake Avenue"
        ],
        "distanceMiles": 0.0236,
        "durationSeconds": 24.675
      },
      {
        "id": "4-0-70",
        "type": 9,
        "instruction": "Bear right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0043,
        "durationSeconds": 4.941
      },
      {
        "id": "4-0-71",
        "type": 24,
        "instruction": "Keep left at the fork.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0167,
        "durationSeconds": 17.761
      },
      {
        "id": "4-0-72",
        "type": 23,
        "instruction": "Keep right to take Glenville Road.",
        "travelType": "foot",
        "streetNames": [
          "Glenville Road"
        ],
        "distanceMiles": 0.3777,
        "durationSeconds": 395.761
      },
      {
        "id": "4-0-73",
        "type": 23,
        "instruction": "Keep right to stay on Glenville Road.",
        "travelType": "foot",
        "streetNames": [
          "Glenville Road"
        ],
        "distanceMiles": 1.6205,
        "durationSeconds": 2011.992
      },
      {
        "id": "4-0-74",
        "type": 16,
        "instruction": "Bear left onto Glenville Street.",
        "travelType": "foot",
        "streetNames": [
          "Glenville Street"
        ],
        "distanceMiles": 0.5983,
        "durationSeconds": 869.296
      },
      {
        "id": "4-0-75",
        "type": 10,
        "instruction": "Turn right onto King Street/NY 120A.",
        "travelType": "foot",
        "streetNames": [
          "King Street",
          "NY 120A"
        ],
        "distanceMiles": 0.7419,
        "durationSeconds": 886.203
      },
      {
        "id": "4-0-76",
        "type": 15,
        "instruction": "Turn left onto Anderson Hill Road.",
        "travelType": "foot",
        "streetNames": [
          "Anderson Hill Road"
        ],
        "distanceMiles": 0.7854,
        "durationSeconds": 899.558
      },
      {
        "id": "4-0-77",
        "type": 23,
        "instruction": "Keep right to stay on Anderson Hill Road.",
        "travelType": "foot",
        "streetNames": [
          "Anderson Hill Road"
        ],
        "distanceMiles": 2.7694,
        "durationSeconds": 3335.082
      },
      {
        "id": "4-0-78",
        "type": 23,
        "instruction": "Keep right to stay on Anderson Hill Road.",
        "travelType": "foot",
        "streetNames": [
          "Anderson Hill Road"
        ],
        "distanceMiles": 0.241,
        "durationSeconds": 292.324
      },
      {
        "id": "4-0-79",
        "type": 17,
        "instruction": "Stay straight to take the ramp.",
        "travelType": "foot",
        "streetNames": [
          "NY 127"
        ],
        "distanceMiles": 0.041,
        "durationSeconds": 47.589
      },
      {
        "id": "4-0-80",
        "type": 24,
        "instruction": "Keep left to take NY 127.",
        "travelType": "foot",
        "streetNames": [
          "NY 127"
        ],
        "distanceMiles": 0.0888,
        "durationSeconds": 93.597
      },
      {
        "id": "4-0-81",
        "type": 8,
        "instruction": "Continue on North Westchester Avenue West.",
        "travelType": "foot",
        "streetNames": [
          "North Westchester Avenue West"
        ],
        "distanceMiles": 0.5778,
        "durationSeconds": 708.781
      },
      {
        "id": "4-0-82",
        "type": 16,
        "instruction": "Bear left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0416,
        "durationSeconds": 52.023
      },
      {
        "id": "4-0-83",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0279,
        "durationSeconds": 34.023
      },
      {
        "id": "4-0-84",
        "type": 4,
        "instruction": "You have arrived at your destination.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      },
      {
        "id": "5-0-0",
        "type": 1,
        "instruction": "Walk southwest on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.018,
        "durationSeconds": 18.832
      },
      {
        "id": "5-0-1",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.1043,
        "durationSeconds": 133.682
      },
      {
        "id": "5-0-2",
        "type": 10,
        "instruction": "Turn right onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0006,
        "durationSeconds": 0.705
      },
      {
        "id": "5-0-3",
        "type": 15,
        "instruction": "Turn left onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0944,
        "durationSeconds": 101.783
      },
      {
        "id": "5-0-4",
        "type": 10,
        "instruction": "Turn right onto the crosswalk.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.647
      },
      {
        "id": "5-0-5",
        "type": 15,
        "instruction": "Turn left onto Main Street/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.53,
        "durationSeconds": 603.131
      },
      {
        "id": "5-0-6",
        "type": 9,
        "instruction": "Bear right onto Tarrytown Road/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "Tarrytown Road",
          "NY 119"
        ],
        "distanceMiles": 1.0233,
        "durationSeconds": 1174.129
      },
      {
        "id": "5-0-7",
        "type": 23,
        "instruction": "Keep right to stay on Tarrytown Road/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "Tarrytown Road",
          "NY 119"
        ],
        "distanceMiles": 0.1621,
        "durationSeconds": 182.567
      },
      {
        "id": "5-0-8",
        "type": 23,
        "instruction": "Keep right to stay on Tarrytown Road/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "Tarrytown Road",
          "NY 119"
        ],
        "distanceMiles": 0.5517,
        "durationSeconds": 631.563
      },
      {
        "id": "5-0-9",
        "type": 9,
        "instruction": "Bear right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.136,
        "durationSeconds": 158.496
      },
      {
        "id": "5-0-10",
        "type": 17,
        "instruction": "Stay straight to take the ramp.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.136,
        "durationSeconds": 161.188
      },
      {
        "id": "5-0-11",
        "type": 9,
        "instruction": "Bear right onto East Main Street/NY 119. Continue on NY 119.",
        "travelType": "foot",
        "streetNames": [
          "NY 119"
        ],
        "distanceMiles": 0.991,
        "durationSeconds": 1143.271
      },
      {
        "id": "5-0-12",
        "type": 24,
        "instruction": "Keep left to take West Main Street/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "West Main Street",
          "NY 119"
        ],
        "distanceMiles": 0.2236,
        "durationSeconds": 288.293
      },
      {
        "id": "5-0-13",
        "type": 24,
        "instruction": "Keep left to stay on NY 119.",
        "travelType": "foot",
        "streetNames": [
          "NY 119"
        ],
        "distanceMiles": 1.1296,
        "durationSeconds": 1314.58
      },
      {
        "id": "5-0-14",
        "type": 23,
        "instruction": "Keep right to take White Plains Road/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "White Plains Road",
          "NY 119"
        ],
        "distanceMiles": 0.8748,
        "durationSeconds": 977.914
      },
      {
        "id": "5-0-15",
        "type": 23,
        "instruction": "Keep right to stay on White Plains Road/NY 119.",
        "travelType": "foot",
        "streetNames": [
          "White Plains Road",
          "NY 119"
        ],
        "distanceMiles": 0.0546,
        "durationSeconds": 57.007
      },
      {
        "id": "5-0-16",
        "type": 10,
        "instruction": "Turn right onto South Broadway/US 9.",
        "travelType": "foot",
        "streetNames": [
          "South Broadway",
          "US 9"
        ],
        "distanceMiles": 0.1404,
        "durationSeconds": 154.334
      },
      {
        "id": "5-0-17",
        "type": 15,
        "instruction": "Turn left onto Tappan Zee Bridge Path/Governor Mario M. Cuomo Bridge Path.",
        "travelType": "foot",
        "streetNames": [
          "Tappan Zee Bridge Path",
          "Governor Mario M. Cuomo Bridge Path"
        ],
        "distanceMiles": 3.5337,
        "durationSeconds": 4084.221
      },
      {
        "id": "5-0-18",
        "type": 10,
        "instruction": "Turn right onto Tappan Zee Bridge Spur Path/Governor Mario M. Cuomo Bridge Side Path.",
        "travelType": "foot",
        "streetNames": [
          "Tappan Zee Bridge Spur Path",
          "Governor Mario M. Cuomo Bridge Side Path"
        ],
        "distanceMiles": 0.0863,
        "durationSeconds": 117.741
      },
      {
        "id": "5-0-19",
        "type": 24,
        "instruction": "Keep left to stay on Tappan Zee Bridge Spur Path/Governor Mario M. Cuomo Bridge Side Path.",
        "travelType": "foot",
        "streetNames": [
          "Tappan Zee Bridge Spur Path",
          "Governor Mario M. Cuomo Bridge Side Path"
        ],
        "distanceMiles": 0.2149,
        "durationSeconds": 244.236
      },
      {
        "id": "5-0-20",
        "type": 8,
        "instruction": "Continue on the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0055,
        "durationSeconds": 6.352
      },
      {
        "id": "5-0-21",
        "type": 10,
        "instruction": "Turn right onto South Franklin Street.",
        "travelType": "foot",
        "streetNames": [
          "South Franklin Street"
        ],
        "distanceMiles": 0.4405,
        "durationSeconds": 504.217
      },
      {
        "id": "5-0-22",
        "type": 15,
        "instruction": "Turn left onto Depew Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Depew Avenue"
        ],
        "distanceMiles": 0.3274,
        "durationSeconds": 457.695
      },
      {
        "id": "5-0-23",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0683,
        "durationSeconds": 68.894
      },
      {
        "id": "5-0-24",
        "type": 15,
        "instruction": "Turn left onto Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.0969,
        "durationSeconds": 129.162
      },
      {
        "id": "5-0-25",
        "type": 24,
        "instruction": "Keep left to take NY 59.",
        "travelType": "foot",
        "streetNames": [
          "NY 59"
        ],
        "distanceMiles": 1.4279,
        "durationSeconds": 1630.898
      },
      {
        "id": "5-0-26",
        "type": 24,
        "instruction": "Keep left to stay on NY 59.",
        "travelType": "foot",
        "streetNames": [
          "NY 59"
        ],
        "distanceMiles": 3.5213,
        "durationSeconds": 4309.243
      },
      {
        "id": "5-0-27",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0099,
        "durationSeconds": 11.294
      },
      {
        "id": "5-0-28",
        "type": 10,
        "instruction": "Turn right onto NY 59.",
        "travelType": "foot",
        "streetNames": [
          "NY 59"
        ],
        "distanceMiles": 1.664,
        "durationSeconds": 2070.365
      },
      {
        "id": "5-0-29",
        "type": 24,
        "instruction": "Keep left to stay on NY 59.",
        "travelType": "foot",
        "streetNames": [
          "NY 59"
        ],
        "distanceMiles": 5.3866,
        "durationSeconds": 6251.583
      },
      {
        "id": "5-0-30",
        "type": 23,
        "instruction": "Keep right to take Lafayette Avenue/NY 59.",
        "travelType": "foot",
        "streetNames": [
          "Lafayette Avenue",
          "NY 59"
        ],
        "distanceMiles": 0.2995,
        "durationSeconds": 329.507
      },
      {
        "id": "5-0-31",
        "type": 10,
        "instruction": "Turn right onto Orange Avenue/US 202/NY 59.",
        "travelType": "foot",
        "streetNames": [
          "Orange Avenue",
          "NY 59"
        ],
        "distanceMiles": 1.9622,
        "durationSeconds": 2311.015
      },
      {
        "id": "5-0-32",
        "type": 23,
        "instruction": "Keep right to take Orange Turnpike/NY 17 North.",
        "travelType": "foot",
        "streetNames": [
          "Orange Turnpike",
          "NY 17 North"
        ],
        "distanceMiles": 1.111,
        "durationSeconds": 1263.119
      },
      {
        "id": "5-0-33",
        "type": 20,
        "instruction": "Take the exit toward Ringwood/Sterling Forest/West Milford.",
        "travelType": "foot",
        "streetNames": [
          "Sterling Mine Road",
          "CR 72"
        ],
        "distanceMiles": 2.8415,
        "durationSeconds": 3589.437
      },
      {
        "id": "5-0-34",
        "type": 10,
        "instruction": "Turn right onto Babcock Hill Road.",
        "travelType": "foot",
        "streetNames": [
          "Babcock Hill Road"
        ],
        "distanceMiles": 0.1478,
        "durationSeconds": 149.023
      },
      {
        "id": "5-0-35",
        "type": 10,
        "instruction": "Turn right onto Sterling Mine Road/CR 72.",
        "travelType": "foot",
        "streetNames": [
          "Sterling Mine Road",
          "CR 72"
        ],
        "distanceMiles": 0.1267,
        "durationSeconds": 139.765
      },
      {
        "id": "5-0-36",
        "type": 10,
        "instruction": "Turn right onto Long Meadow Road/CR 84.",
        "travelType": "foot",
        "streetNames": [
          "Long Meadow Road",
          "CR 84"
        ],
        "distanceMiles": 2.675,
        "durationSeconds": 3507.05
      },
      {
        "id": "5-0-37",
        "type": 23,
        "instruction": "Keep right to stay on Long Meadow Road/CR 84.",
        "travelType": "foot",
        "streetNames": [
          "Long Meadow Road",
          "CR 84"
        ],
        "distanceMiles": 0.8779,
        "durationSeconds": 997.414
      },
      {
        "id": "5-0-38",
        "type": 15,
        "instruction": "Turn left onto Old Forge Road.",
        "travelType": "foot",
        "streetNames": [
          "Old Forge Road"
        ],
        "distanceMiles": 0.2789,
        "durationSeconds": 327.46
      },
      {
        "id": "5-0-39",
        "type": 15,
        "instruction": "Turn left onto Sterling Lake Road.",
        "travelType": "foot",
        "streetNames": [
          "Sterling Lake Road"
        ],
        "distanceMiles": 1.1122,
        "durationSeconds": 1392.3
      },
      {
        "id": "5-0-40",
        "type": 24,
        "instruction": "Keep left to take Sterling Valley Loop.",
        "travelType": "foot",
        "streetNames": [
          "Sterling Valley Loop"
        ],
        "distanceMiles": 1.5099,
        "durationSeconds": 2403.519
      },
      {
        "id": "5-0-41",
        "type": 9,
        "instruction": "Bear right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.095,
        "durationSeconds": 99.359
      },
      {
        "id": "5-0-42",
        "type": 15,
        "instruction": "Turn left onto Minturn Bridge Road/NY 17A.",
        "travelType": "foot",
        "streetNames": [
          "Minturn Bridge Road",
          "NY 17A"
        ],
        "distanceMiles": 0.2827,
        "durationSeconds": 338.64
      },
      {
        "id": "5-0-43",
        "type": 10,
        "instruction": "Turn right onto Old Tuxedo Road.",
        "travelType": "foot",
        "streetNames": [
          "Old Tuxedo Road"
        ],
        "distanceMiles": 1.3719,
        "durationSeconds": 1624.867
      },
      {
        "id": "5-0-44",
        "type": 22,
        "instruction": "Keep straight to take Jarmain Road.",
        "travelType": "foot",
        "streetNames": [
          "Jarmain Road"
        ],
        "distanceMiles": 0.6027,
        "durationSeconds": 1150.914
      },
      {
        "id": "5-0-45",
        "type": 15,
        "instruction": "Turn left onto State Highway 17A/NY 17A.",
        "travelType": "foot",
        "streetNames": [
          "State Highway 17A",
          "NY 17A"
        ],
        "distanceMiles": 0.0062,
        "durationSeconds": 7.058
      },
      {
        "id": "5-0-46",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.2454,
        "durationSeconds": 437.753
      },
      {
        "id": "5-0-47",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.095,
        "durationSeconds": 208.511
      },
      {
        "id": "5-0-48",
        "type": 10,
        "instruction": "Turn right.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0118,
        "durationSeconds": 16.093
      },
      {
        "id": "5-0-49",
        "type": 15,
        "instruction": "Turn left onto Continental Road.",
        "travelType": "foot",
        "streetNames": [
          "Continental Road"
        ],
        "distanceMiles": 0.0882,
        "durationSeconds": 111.812
      },
      {
        "id": "5-0-50",
        "type": 9,
        "instruction": "Bear right onto Striper Road.",
        "travelType": "foot",
        "streetNames": [
          "Striper Road"
        ],
        "distanceMiles": 0.0428,
        "durationSeconds": 44.808
      },
      {
        "id": "5-0-51",
        "type": 16,
        "instruction": "Bear left onto State Highway 17A/NY 17A.",
        "travelType": "foot",
        "streetNames": [
          "State Highway 17A",
          "NY 17A"
        ],
        "distanceMiles": 1.6217,
        "durationSeconds": 1881.898
      },
      {
        "id": "5-0-52",
        "type": 24,
        "instruction": "Keep left to stay on State Highway 17A/NY 17A.",
        "travelType": "foot",
        "streetNames": [
          "State Highway 17A",
          "NY 17A"
        ],
        "distanceMiles": 0.727,
        "durationSeconds": 816.55
      },
      {
        "id": "5-0-53",
        "type": 10,
        "instruction": "Turn right onto Ketchum Road.",
        "travelType": "foot",
        "streetNames": [
          "Ketchum Road"
        ],
        "distanceMiles": 0.4728,
        "durationSeconds": 509.617
      },
      {
        "id": "5-0-54",
        "type": 9,
        "instruction": "Bear right onto State Highway 17A/NY 17A. Continue on NY 17A.",
        "travelType": "foot",
        "streetNames": [
          "NY 17A"
        ],
        "distanceMiles": 0.9854,
        "durationSeconds": 1133.402
      },
      {
        "id": "5-0-55",
        "type": 10,
        "instruction": "Turn right onto Park Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Park Avenue"
        ],
        "distanceMiles": 0.2013,
        "durationSeconds": 211.41
      },
      {
        "id": "5-0-56",
        "type": 15,
        "instruction": "Turn left onto Parkway Avenue.",
        "travelType": "foot",
        "streetNames": [
          "Parkway Avenue"
        ],
        "distanceMiles": 0.2236,
        "durationSeconds": 240.734
      },
      {
        "id": "5-0-57",
        "type": 10,
        "instruction": "Turn right onto South Street.",
        "travelType": "foot",
        "streetNames": [
          "South Street"
        ],
        "distanceMiles": 0.0882,
        "durationSeconds": 110.257
      },
      {
        "id": "5-0-58",
        "type": 15,
        "instruction": "Turn left onto 2nd Street.",
        "travelType": "foot",
        "streetNames": [
          "2nd Street"
        ],
        "distanceMiles": 0.0987,
        "durationSeconds": 107.152
      },
      {
        "id": "5-0-59",
        "type": 10,
        "instruction": "Turn right onto Oakland Avenue/NY 17A/ NY 94.",
        "travelType": "foot",
        "streetNames": [
          "Oakland Avenue",
          "NY 17A",
          " NY 94"
        ],
        "distanceMiles": 0.128,
        "durationSeconds": 137.617
      },
      {
        "id": "5-0-60",
        "type": 15,
        "instruction": "Turn left onto West Street.",
        "travelType": "foot",
        "streetNames": [
          "West Street"
        ],
        "distanceMiles": 1.1905,
        "durationSeconds": 1403.765
      },
      {
        "id": "5-0-61",
        "type": 10,
        "instruction": "Turn right onto County Road 1A/CR 1A.",
        "travelType": "foot",
        "streetNames": [
          "County Road 1A",
          "CR 1A"
        ],
        "distanceMiles": 1.2234,
        "durationSeconds": 1563.488
      },
      {
        "id": "5-0-62",
        "type": 15,
        "instruction": "Turn left onto Waterbury Road.",
        "travelType": "foot",
        "streetNames": [
          "Waterbury Road"
        ],
        "distanceMiles": 1.1103,
        "durationSeconds": 1342.191
      },
      {
        "id": "5-0-63",
        "type": 24,
        "instruction": "Keep left to stay on Waterbury Road.",
        "travelType": "foot",
        "streetNames": [
          "Waterbury Road"
        ],
        "distanceMiles": 0.0316,
        "durationSeconds": 36
      },
      {
        "id": "5-0-64",
        "type": 16,
        "instruction": "Bear left onto Blooms Corners Road.",
        "travelType": "foot",
        "streetNames": [
          "Blooms Corners Road"
        ],
        "distanceMiles": 0.3287,
        "durationSeconds": 348.761
      },
      {
        "id": "5-0-65",
        "type": 23,
        "instruction": "Keep right to take Newport Bridge Road.",
        "travelType": "foot",
        "streetNames": [
          "Newport Bridge Road"
        ],
        "distanceMiles": 1.4179,
        "durationSeconds": 1676.046
      },
      {
        "id": "5-0-66",
        "type": 15,
        "instruction": "Turn left to stay on Newport Bridge Road.",
        "travelType": "foot",
        "streetNames": [
          "Newport Bridge Road"
        ],
        "distanceMiles": 2.857,
        "durationSeconds": 3479.523
      },
      {
        "id": "5-0-67",
        "type": 15,
        "instruction": "Turn left onto Furman Lane.",
        "travelType": "foot",
        "streetNames": [
          "Furman Lane"
        ],
        "distanceMiles": 0.2218,
        "durationSeconds": 279.003
      },
      {
        "id": "5-0-68",
        "type": 15,
        "instruction": "Turn left onto Liberty Corners Road/CR 88.",
        "travelType": "foot",
        "streetNames": [
          "Liberty Corners Road",
          "CR 88"
        ],
        "distanceMiles": 0.9401,
        "durationSeconds": 1106.218
      },
      {
        "id": "5-0-69",
        "type": 10,
        "instruction": "Turn right onto Oil City Road.",
        "travelType": "foot",
        "streetNames": [
          "Oil City Road"
        ],
        "distanceMiles": 2.5929,
        "durationSeconds": 3326.746
      },
      {
        "id": "5-0-70",
        "type": 9,
        "instruction": "Bear right onto Route 284/NY 284.",
        "travelType": "foot",
        "streetNames": [
          "Route 284",
          "NY 284"
        ],
        "distanceMiles": 0.5766,
        "durationSeconds": 723.984
      },
      {
        "id": "5-0-71",
        "type": 24,
        "instruction": "Keep left to take Main Street.",
        "travelType": "foot",
        "streetNames": [
          "Main Street"
        ],
        "distanceMiles": 0.3386,
        "durationSeconds": 444.773
      },
      {
        "id": "5-0-72",
        "type": 24,
        "instruction": "Keep left to take County Road 36/CR 36.",
        "travelType": "foot",
        "streetNames": [
          "County Road 36",
          "CR 36"
        ],
        "distanceMiles": 0.6201,
        "durationSeconds": 810.015
      },
      {
        "id": "5-0-73",
        "type": 10,
        "instruction": "Turn right onto Mt Salem Road.",
        "travelType": "foot",
        "streetNames": [
          "Mt Salem Road"
        ],
        "distanceMiles": 2.3077,
        "durationSeconds": 3306.75
      },
      {
        "id": "5-0-74",
        "type": 10,
        "instruction": "Turn right onto Ferguson Road.",
        "travelType": "foot",
        "streetNames": [
          "Ferguson Road"
        ],
        "distanceMiles": 0.4442,
        "durationSeconds": 555.179
      },
      {
        "id": "5-0-75",
        "type": 16,
        "instruction": "Bear left onto Appalachian Trail.",
        "travelType": "foot",
        "streetNames": [
          "Appalachian Trail"
        ],
        "distanceMiles": 0.0167,
        "durationSeconds": 19.062
      },
      {
        "id": "5-0-76",
        "type": 15,
        "instruction": "Turn left to stay on Appalachian Trail.",
        "travelType": "foot",
        "streetNames": [
          "Appalachian Trail"
        ],
        "distanceMiles": 1.8448,
        "durationSeconds": 2569.296
      },
      {
        "id": "5-0-77",
        "type": 15,
        "instruction": "Turn left to stay on Appalachian Trail.",
        "travelType": "foot",
        "streetNames": [
          "Appalachian Trail"
        ],
        "distanceMiles": 1.2334,
        "durationSeconds": 1863.562
      },
      {
        "id": "5-0-78",
        "type": 10,
        "instruction": "Turn right to stay on Appalachian Trail.",
        "travelType": "foot",
        "streetNames": [
          "Appalachian Trail"
        ],
        "distanceMiles": 0.479,
        "durationSeconds": 1104.796
      },
      {
        "id": "5-0-79",
        "type": 10,
        "instruction": "Turn right onto Monument/Shawangunk Ridge Trail.",
        "travelType": "foot",
        "streetNames": [
          "Monument/Shawangunk Ridge Trail"
        ],
        "distanceMiles": 0.0627,
        "durationSeconds": 130.468
      },
      {
        "id": "5-0-80",
        "type": 10,
        "instruction": "Turn right onto Park Road.",
        "travelType": "foot",
        "streetNames": [
          "Park Road"
        ],
        "distanceMiles": 0.2833,
        "durationSeconds": 505.351
      },
      {
        "id": "5-0-81",
        "type": 15,
        "instruction": "Turn left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0801,
        "durationSeconds": 138.984
      },
      {
        "id": "5-0-82",
        "type": 16,
        "instruction": "Bear left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0049,
        "durationSeconds": 5.648
      },
      {
        "id": "5-0-83",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0217,
        "durationSeconds": 22.726
      },
      {
        "id": "5-0-84",
        "type": 15,
        "instruction": "Turn left onto the walkway.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0.0054,
        "durationSeconds": 6.843
      },
      {
        "id": "5-0-85",
        "type": 6,
        "instruction": "Your destination is on the left.",
        "travelType": "foot",
        "streetNames": [],
        "distanceMiles": 0,
        "durationSeconds": 0
      }
    ]
  },
  "createdAt": null,
  "updatedAt": null
};